import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";

// Miércoles 6 de enero de 2027.
async function preparar(objetivo) {
  const reloj = { ahora: new Date(2027, 0, 6, 10) };
  const almacen = crearAlmacen(crearPersistenciaMemoria(crearDatosVacios()), () => reloj.ahora);
  await almacen.activarModulo("agua", true);
  if (objetivo) await almacen.guardarObjetivoAgua(objetivo);
  return { almacen, reloj };
}
const HOY = "2027-01-06";

test("sin objetivo no propone ninguna cantidad: pide configurarlo", async () => {
  const { almacen } = await preparar();
  const dia = await almacen.cargarDia();
  assert.equal(dia.vasos, null);
  assert.deepEqual(dia.sinConfigurar, ["agua"]);
  assert.equal((await almacen.cargarAgua()).objetivo, null);
});

test("cada gota se llena y se vacía por separado", async () => {
  const { almacen } = await preparar(4);
  await almacen.marcarVaso(HOY, 2, true);
  assert.deepEqual((await almacen.cargarDia()).vasos, [false, false, true, false]);
  await almacen.marcarVaso(HOY, 2, false);
  assert.deepEqual((await almacen.cargarDia()).vasos, [false, false, false, false]);
  await assert.rejects(almacen.marcarVaso(HOY, 4, true));
});

test("cada día empieza de cero y el anterior se conserva", async () => {
  const { almacen, reloj } = await preparar(2);
  await almacen.marcarVaso(HOY, 0, true);
  reloj.ahora = new Date(2027, 0, 7, 0, 5);
  assert.deepEqual((await almacen.cargarDia()).vasos, [false, false]);
  const { semana } = await almacen.cargarEstadisticas();
  assert.deepEqual(semana.at(-2).agua, { hechos: 1, previstos: 2 });
});

test("cambiar el objetivo mantiene los vasos de hoy y no altera el pasado", async () => {
  const { almacen, reloj } = await preparar(4);
  await almacen.marcarVaso(HOY, 3, true);
  await almacen.guardarObjetivoAgua(6);
  assert.deepEqual((await almacen.cargarDia()).vasos, [false, false, false, true, false, false]);
  await almacen.guardarObjetivoAgua(2);
  assert.deepEqual((await almacen.cargarDia()).vasos, [true, false]);
  reloj.ahora = new Date(2027, 0, 7, 10);
  await almacen.guardarObjetivoAgua(5);
  const { semana } = await almacen.cargarEstadisticas();
  assert.equal(semana.at(-2).agua.previstos, 2);
});

test("Estadísticas cuenta 3 de 6 vasos como la mitad, y no como horas", async () => {
  const { almacen } = await preparar(6);
  for (const vaso of [0, 1, 2]) await almacen.marcarVaso(HOY, vaso, true);
  const { semana, mes, anio } = await almacen.cargarEstadisticas();
  for (const tramos of [semana, mes, anio]) {
    assert.deepEqual(tramos.at(-1).agua, { hechos: 3, previstos: 6 });
    assert.equal(tramos.at(-1).minutos, 0);
  }
  await almacen.activarModulo("agua", false);
  assert.equal(await almacen.cargarEstadisticas(), null);
  assert.equal((await almacen.cargarDia()).vasos, null);
});

test("rechaza objetivos que no son válidos", async () => {
  const { almacen } = await preparar(3);
  for (const malo of [0, -1, 2.5, 21, "4", NaN]) await assert.rejects(almacen.guardarObjetivoAgua(malo));
  assert.equal((await almacen.cargarAgua()).objetivo, 3);
});
