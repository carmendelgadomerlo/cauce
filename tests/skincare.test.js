import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";

const TODOS = [1, 2, 3, 4, 5, 6, 7];
const HOY = "2027-01-06"; // miércoles

async function preparar() {
  const reloj = { ahora: new Date(2027, 0, 6, 8, 0) };
  const almacen = crearAlmacen(crearPersistenciaMemoria(crearDatosVacios()), () => reloj.ahora);
  await almacen.activarModulo("skincare", true);
  const anadir = async (nombre, momento, dias = TODOS, aparato = "") =>
    `skincare:${await almacen.guardar("skincare", { nombre, momento, dias, producto: "Gel", aparato })}`;
  const deHoy = async () => (await almacen.cargarDia()).skincare;
  return { almacen, reloj, anadir, deHoy };
}

test("salen solo los pasos que tocan, en su orden y con producto y aparato", async () => {
  const { almacen, anadir, deHoy } = await preparar();
  const uno = await anadir("Limpieza", "manana", TODOS, "Modo suave");
  const dos = await anadir("Crema", "manana");
  await anadir("Mascarilla", "noche", [7]);
  assert.deepEqual((await deHoy()).map((paso) => paso.titulo), ["Limpieza", "Crema"]);
  assert.equal((await deHoy())[0].detalle, "Gel · Modo suave");
  await almacen.intercambiar("skincare", uno.split(":")[1], dos.split(":")[1]);
  assert.deepEqual((await deHoy()).map((paso) => paso.titulo), ["Crema", "Limpieza"]);
});

test("«Marcar todo» respeta la hora de lo ya marcado y no toca la otra rutina", async () => {
  const { almacen, reloj, anadir, deHoy } = await preparar();
  const manana = [await anadir("Limpieza", "manana"), await anadir("Crema", "manana")];
  await anadir("Limpieza", "noche");
  await deHoy();
  await almacen.marcarRutinas(HOY, [manana[0]], true);
  reloj.ahora = new Date(2027, 0, 6, 8, 10);
  assert.deepEqual(await almacen.marcarRutinas(HOY, manana, true), ["08:00", "08:10"]);
  assert.deepEqual((await deHoy()).map((paso) => paso.hora), ["08:00", "08:10", null]);
});

test("si un paso ya no existe, «Marcar todo» no guarda nada a medias", async () => {
  const { almacen, anadir, deHoy } = await preparar();
  const paso = await anadir("Limpieza", "manana");
  await deHoy();
  await assert.rejects(almacen.marcarRutinas(HOY, [paso, "skincare:otro"], true));
  assert.equal((await deHoy())[0].hora, null);
});

test("los pasos olvidados no se acumulan y Estadísticas cuenta la parte hecha", async () => {
  const { almacen, reloj, anadir, deHoy } = await preparar();
  const paso = await anadir("Limpieza", "manana");
  await anadir("Crema", "manana");
  await anadir("Limpieza", "noche");
  await deHoy();
  await almacen.marcarRutinas(HOY, [paso], true);
  reloj.ahora = new Date(2027, 0, 7, 8, 0);
  assert.equal((await deHoy()).length, 3);
  const { semana } = await almacen.cargarEstadisticas();
  assert.deepEqual(semana.at(-2).skincare, { hechos: 1, previstos: 3 });
  assert.deepEqual(semana.at(-1).skincare, { hechos: 0, previstos: 3 });
});

test("rechaza una rutina que no sea de mañana o de noche", async () => {
  const { almacen, anadir } = await preparar();
  await assert.rejects(anadir("Limpieza", "tarde"));
  assert.equal((await almacen.listar("skincare")).length, 0);
});
