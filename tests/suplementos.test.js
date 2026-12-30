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
    almacen.guardar("suplementos", { nombre, momento: "manana", dias, nota: "Con agua" });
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
  assert.deepEqual(await almacen.marcarRutinas(HOY, [`suplementos:${id}`], true), ["09:05"]);
  assert.deepEqual((await deHoy()).map((uno) => uno.hora), ["09:05", null]);
  // Marcarlo otra vez, por ejemplo desde otra pestaña, no cambia la primera hora.
  reloj.ahora = new Date(2027, 0, 6, 14, 30);
  assert.deepEqual(await almacen.marcarRutinas(HOY, [`suplementos:${id}`], true), ["09:05"]);
  assert.deepEqual(await almacen.marcarRutinas(HOY, [`suplementos:${id}`], false), [null]);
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
  await almacen.marcarRutinas(HOY, [`suplementos:${id}`], true);
  await almacen.guardar("suplementos", { id, nombre: "Otro nombre", momento: "noche", dias: [1], nota: "" });
  assert.equal((await deHoy())[0].hora, "09:05");
  await almacen.borrar("suplementos", id);
  assert.equal((await deHoy())[0].hora, "09:05");
});

test("Estadísticas cuenta 1 de 2 como la mitad, y no como horas", async () => {
  const { almacen, anadir, deHoy } = await preparar();
  const id = await anadir("Uno");
  await anadir("Dos");
  await deHoy();
  await almacen.marcarRutinas(HOY, [`suplementos:${id}`], true);
  const tramo = (await almacen.cargarEstadisticas()).semana.at(-1);
  assert.deepEqual(tramo.suplementos, { hechos: 1, previstos: 2 });
  assert.equal(tramo.minutos, 0);
});
