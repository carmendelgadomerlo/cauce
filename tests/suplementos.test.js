import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";

const TODOS = [1, 2, 3, 4, 5, 6, 7];
const HOY = "2027-01-06"; // miércoles

async function preparar() {
  const reloj = { ahora: new Date(2027, 0, 6, 9, 5) };
  const almacen = crearAlmacen(crearPersistenciaMemoria(crearDatosVacios()), () => reloj.ahora);
  await almacen.activarModulo("suplementos", true);
  const anadir = (nombre, dias = TODOS) =>
    almacen.guardar("suplementos", { nombre, tomas: [{ id: "1", momento: "manana" }], dias, nota: "Con agua" });
  const deHoy = async () => (await almacen.cargarDia()).suplementos;
  return { almacen, reloj, anadir, deHoy };
}

test("solo salen los que tocan ese día y con el módulo activo", async () => {
  const { almacen, anadir, deHoy } = await preparar();
  assert.deepEqual((await almacen.cargarDia()).sinConfigurar, ["suplementos"]);
  await anadir("Uno");
  await anadir("Solo lunes", [1]);
  assert.deepEqual((await deHoy()).map((uno) => uno.titulo), ["Uno"]);
  await almacen.activarModulo("suplementos", false);
  assert.deepEqual(await deHoy(), []);
});

test("cada uno guarda la hora en que se marcó, sin tocar los demás", async () => {
  const { almacen, reloj, anadir, deHoy } = await preparar();
  const id = await anadir("Uno");
  await anadir("Dos");
  await deHoy();
  assert.deepEqual(await almacen.marcarRutinas(HOY, [`suplementos:${id}:1`], true), ["09:05"]);
  assert.deepEqual((await deHoy()).map((uno) => uno.hora), ["09:05", null]);
  // Marcarlo otra vez, por ejemplo desde otra pestaña, no cambia la primera hora.
  reloj.ahora = new Date(2027, 0, 6, 14, 30);
  assert.deepEqual(await almacen.marcarRutinas(HOY, [`suplementos:${id}:1`], true), ["09:05"]);
  assert.deepEqual(await almacen.marcarRutinas(HOY, [`suplementos:${id}:1`], false), [null]);
  await assert.rejects(almacen.marcarRutinas(HOY, ["suplementos:otro"], true));
});

test("un olvido de ayer no se acumula hoy, tampoco tras varios días sin abrir", async () => {
  const { reloj, anadir, deHoy } = await preparar();
  await anadir("Uno");
  assert.equal((await deHoy()).length, 1);
  reloj.ahora = new Date(2027, 0, 11, 8, 0);
  const hoy = await deHoy();
  assert.equal(hoy.length, 1);
  assert.equal(hoy[0].hora, null);
});

test("lo ya marcado no se pierde al editar o borrar el suplemento", async () => {
  const { almacen, anadir, deHoy } = await preparar();
  const id = await anadir("Uno");
  await deHoy();
  await almacen.marcarRutinas(HOY, [`suplementos:${id}:1`], true);
  await almacen.guardar("suplementos", { id, nombre: "Otro nombre", tomas: [{ id: "2", momento: "noche" }], dias: [1], nota: "" });
  assert.equal((await deHoy())[0].hora, "09:05");
  await almacen.borrar("suplementos", id);
  assert.equal((await deHoy())[0].hora, "09:05");
});

test("Estadísticas cuenta 1 de 2 como la mitad, y no como horas", async () => {
  const { almacen, anadir, deHoy } = await preparar();
  const id = await anadir("Uno");
  await anadir("Dos");
  await deHoy();
  await almacen.marcarRutinas(HOY, [`suplementos:${id}:1`], true);
  const tramo = (await almacen.cargarEstadisticas()).semana.at(-1);
  assert.deepEqual(tramo.suplementos, { hechos: 1, previstos: 2 });
  assert.equal(tramo.minutos, 0);
});

test("con dos tomas, cada una tiene su tick y van en el orden del día", async () => {
  const { almacen, anadir, deHoy } = await preparar();
  const id = await almacen.guardar("suplementos", {
    nombre: "Doble", dias: TODOS, nota: "", tomas: [{ id: "a", momento: "noche" }, { id: "b", hora: "08:30" }, { id: "c", hora: "21:15" }],
  });
  await anadir("Uno"); // Por la mañana, sin hora.
  const filas = (await deHoy()).map(({ titulo, momento, prevista }) => [titulo, momento, prevista ?? null]);
  assert.deepEqual(filas, [["Uno", "manana", null], ["Doble", "manana", "08:30"], ["Doble", "noche", null], ["Doble", "noche", "21:15"]]);
  await almacen.marcarRutinas(HOY, [`suplementos:${id}:a`], true);
  assert.deepEqual((await deHoy()).map(({ hora }) => hora), [null, null, "09:05", null]);
  for (const tomas of [[], [{ id: "a" }], [{ id: "a", hora: "25:00" }], "no"]) {
    await assert.rejects(almacen.guardar("suplementos", { nombre: "Mal", dias: TODOS, nota: "", tomas }));
  }
});

// --- Reponer

async function prepararBote(quedan, antelacion = "3") {
  const base = await preparar();
  await base.almacen.activarModulo("renovaciones", true);
  const tomas = [{ id: "1", momento: "manana" }, { id: "2", momento: "noche" }];
  const id = await base.almacen.guardar("suplementos", { nombre: "Bote", dias: TODOS, nota: "", tomas, reponer: true, quedan, antelacion });
  const avisos = async () => (await base.almacen.listar("renovaciones")).map(({ nombre, fecha, hecha }) => [nombre, fecha, hecha]);
  const bote = async () => (await base.almacen.listar("suplementos"))[0];
  return { ...base, id, avisos, bote };
}

test("cada tick resta una toma y desmarcar la devuelve, una sola vez", async () => {
  const { almacen, id, bote } = await prepararBote(100);
  const claves = [`suplementos:${id}:1`, `suplementos:${id}:2`];
  await almacen.cargarDia();
  await almacen.marcarRutinas(HOY, claves, true);
  await almacen.marcarRutinas(HOY, claves, true);
  assert.equal((await bote()).quedan, 98);
  await almacen.marcarRutinas(HOY, [claves[0]], false);
  await almacen.marcarRutinas(HOY, [claves[0]], false);
  assert.equal((await bote()).quedan, 99);
  // Con el bote a cero no baja más ni devuelve lo que no quitó.
  await almacen.guardar("suplementos", { ...(await bote()), quedan: 0 });
  await almacen.marcarRutinas(HOY, [claves[0]], true);
  await almacen.marcarRutinas(HOY, [claves[0]], false);
  assert.equal((await bote()).quedan, 0);
});

test("el recordatorio de compra se crea una vez, con la antelación elegida", async () => {
  const { almacen, reloj, id, avisos, bote } = await prepararBote(9); // Hoy y tres días más: faltan el domingo 10.
  assert.deepEqual(await avisos(), []);
  await almacen.guardar("suplementos", { ...(await bote()), quedan: 7 });
  assert.deepEqual(await avisos(), [["Comprar Bote", "2027-01-09", false]]);
  await almacen.cargarDia();
  assert.equal((await avisos()).length, 1);

  // Hecho sin apuntar el bote nuevo: no se repite, ni al día siguiente.
  const [{ id: aviso }] = await almacen.listar("renovaciones");
  await almacen.renovar(aviso);
  reloj.ahora = new Date(2027, 0, 7, 9);
  assert.deepEqual((await avisos()).map(([, , hecha]) => hecha), [true]);
  // Con el bote nuevo vuelve a contar desde cero.
  await almacen.reponerSuplemento(id, 60);
  assert.equal((await bote()).quedan, 67);
  await almacen.guardar("suplementos", { ...(await bote()), quedan: 2 });
  assert.deepEqual((await avisos()).map(([, , hecha]) => hecha), [true, false]);
  // Si se corrige a mano, el aviso que sobra desaparece.
  await almacen.guardar("suplementos", { ...(await bote()), quedan: 200 });
  assert.deepEqual((await avisos()).map(([, , hecha]) => hecha), [true]);
});
