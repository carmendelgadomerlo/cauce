// «Tus días» se colorea solo con lo hecho.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";
import { colorDe } from "../js/plan/resultados.js";

const HOY = "2027-01-06"; // miércoles
const TODOS = [1, 2, 3, 4, 5, 6, 7];

async function preparar({ modulos = ["agua", "deporte", "skincare"], ...cambios } = {}) {
  const base = crearDatosVacios();
  const datos = { ...base, preferencias: { ...base.preferencias, modulos: ["plan", "dias", ...modulos] }, ...cambios };
  const reloj = { ahora: new Date(2027, 0, 6, 10) };
  const persistencia = crearPersistenciaMemoria(datos);
  const almacen = crearAlmacen(persistencia, () => reloj.ahora);
  const ir = (dia) => (reloj.ahora = new Date(2027, 0, dia, 10));
  const color = async (fecha = HOY) => (await almacen.cargarDias())[fecha]?.color ?? null;
  return { almacen, ir, color, persistencia };
}
const DEPORTE = [{ id: "yoga", tipo: "yoga", nota: "", dias: TODOS, minutos: 60 }];
const agua = (objetivo) => ({ objetivo, dias: {} });
const tarea = (id, mas) => ({ id, titulo: id, minutos: 30, fecha: HOY, objetivoId: null, modo: "", exigente: false, hecha: false, ...mas });

test("cada módulo previsto pesa lo mismo, y los límites son 40 % y 75 %", () => {
  const parte = (hecho, previsto) => ({ modulo: "agua", hecho, previsto });
  const colores = [[parte(3, 4)], [parte(74, 100)], [parte(2, 5)], [parte(39, 100)], [parte(1, 1), parte(0, 100)], [parte(9, 3), parte(0, 1)]].map(colorDe);
  assert.deepEqual(colores, ["genial", "bien", "bien", "regular", "bien", "bien"]);
  assert.deepEqual([[], [parte(0, 6)], [parte(5, 0)]].map(colorDe), [null, null, null], "sin nada hecho o sin nada previsto, sin color");
});

test("un día vacío, a medias y entero, al momento", async () => {
  const { almacen, color } = await preparar({ agua: agua(2), deporte: DEPORTE, tareas: [tarea("t1")] });
  await almacen.cargarDia();
  assert.equal(await color(), null);
  await almacen.marcarVaso(HOY, 0, true); // agua ½, deporte 0, tareas 0
  assert.equal(await color(), "regular");
  await almacen.marcarActividad(HOY, "deporte:yoga", true);
  assert.equal(await color(), "bien");
  await almacen.marcarTarea("t1", true);
  await almacen.marcarVaso(HOY, 1, true);
  assert.equal(await color(), "genial");
  const { partes } = (await almacen.cargarDias())[HOY];
  assert.deepEqual(partes.map(({ modulo, hecho }) => [modulo, hecho]), [["deporte", 60], ["plan", 1], ["agua", 2]]);
});

test("sin nada previsto no hay color, aunque la app esté abierta", async () => {
  const { almacen, ir } = await preparar();
  await almacen.cargarDia();
  ir(7);
  assert.deepEqual(await almacen.cargarDias(), {});
});

test("lo aligerado y lo pasado a otro día no restan", async () => {
  const tareas = [tarea("hecha", { hecha: true }), tarea("dificil", { exigente: true }), tarea("otra")];
  const { almacen, color } = await preparar({ modulos: ["energia"], tareas });
  await almacen.cargarDia();
  assert.equal(await color(), "regular");
  await almacen.aligerarDia();
  assert.equal(await color(), "bien");
  await almacen.guardar("tareas", tarea("otra", { fecha: "2027-01-08" }));
  assert.equal(await color(), "genial");
});

test("lo que va por semana y los recordatorios suman si se hacen, y si no, no restan", async () => {
  const paso = { nombre: "Luz", momento: "noche", producto: "", aparato: "" };
  const { almacen, color } = await preparar({ modulos: ["agua", "skincare", "renovaciones"], agua: agua(2) });
  await almacen.guardar("skincare", { ...paso, frecuencia: "semana", veces: 2 });
  const id = await almacen.guardar("renovaciones", { nombre: "Seguro", categoria: "otros", fecha: HOY, repeticion: "no" });
  await almacen.cargarDia();
  await almacen.marcarVaso(HOY, 0, true);
  assert.equal(await color(), "bien", "solo cuenta el agua: la mitad");
  await almacen.renovar(id);
  assert.equal(await color(), "genial");
  await almacen.deshacerRenovacion(id);
  assert.equal(await color(), "bien");
});

test("al terminar el día queda guardado: la configuración de después no lo cambia", async () => {
  const { almacen, ir, color } = await preparar({ agua: agua(2), deporte: DEPORTE, tareas: [tarea("t1")] });
  await almacen.cargarDia();
  await almacen.marcarVaso(HOY, 0, true);
  await almacen.marcarVaso(HOY, 1, true);
  assert.equal(await color(), "regular"); // Un tercio.
  ir(7);
  await almacen.cargarDia(); // La tarea sin hacer se mueve a hoy, pero ayer se quedó sin hacer.
  assert.equal(await color(), "regular");
  await almacen.activarModulo("deporte", false);
  await almacen.borrar("deporte", "yoga");
  await almacen.borrar("tareas", "t1");
  await almacen.guardarObjetivoAgua(9);
  assert.equal(await color(), "regular");
  // Corregir algo de ese día lo recalcula con lo que tenía previsto.
  await almacen.marcarActividad(HOY, "deporte:yoga", true);
  assert.equal(await color(), "bien");
  assert.equal(await color("2027-01-07"), null);
});

test("el color elegido a mano manda, y se puede volver al automático", async () => {
  const { almacen, color } = await preparar({ agua: agua(1), animo: { "2026-12-20": "regular" } });
  await almacen.cargarDia();
  await almacen.marcarVaso(HOY, 0, true);
  await almacen.guardarAnimo(HOY, "regular");
  assert.deepEqual([await color(), await color("2026-12-20")], ["regular", "regular"]);
  await almacen.guardarAnimo(HOY, null);
  assert.equal(await color(), "genial");
  await almacen.guardarAnimo("2026-12-30", "bien");
  for (const fecha of ["2026-12-29", "2027-01-07"]) await assert.rejects(almacen.guardarAnimo(fecha, "bien"));
  await assert.rejects(almacen.guardarAnimo(HOY, "fatal"));
});

test("de los días anteriores solo se calculan los que tienen sus listas guardadas", async () => {
  const { almacen, color } = await preparar({
    agua: { objetivo: 2, dias: { "2027-01-04": [true, true] } },
    tareas: [tarea("a", { fecha: "2027-01-04", hecha: true }), tarea("b", { fecha: "2027-01-03", hecha: true })],
  });
  await almacen.cargarDia();
  assert.deepEqual([await color("2027-01-04"), await color("2027-01-03")], ["genial", null]);
});

test("los resultados van en la copia, y una copia antigua los calcula", async () => {
  const { almacen, ir, persistencia } = await preparar({ agua: agua(2) });
  await almacen.cargarDia();
  await almacen.marcarVaso(HOY, 0, true);
  ir(7);
  const dias = await almacen.cargarDias();
  const copia = await almacen.exportar();
  await almacen.restaurar(copia);
  assert.deepEqual(await almacen.cargarDias(), dias);
  assert.deepEqual(persistencia.leer().resultados.dias[HOY], [{ modulo: "agua", hecho: 1, previsto: 2 }]);
  const rota = JSON.parse(copia);
  rota.resultados.dias[HOY][0].modulo = "otro";
  await assert.rejects(almacen.restaurar(JSON.stringify(rota)));

  const antigua = readFileSync(new URL("datos/version-3.json", import.meta.url), "utf8");
  await almacen.restaurar(antigua);
  const recuperados = await almacen.cargarDias();
  const { animo } = JSON.parse(antigua);
  assert.ok(Object.keys(recuperados).length > Object.keys(animo).length - 5);
  for (const [dia, valor] of Object.entries(animo)) assert.deepEqual([recuperados[dia].color, recuperados[dia].elegido], [valor, valor], dia);
});
