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
  const guardar = (nombre, momento, mas) => almacen.guardar("skincare", { nombre, momento, producto: "Gel", ...mas });
  const anadir = async (nombre, momento, dias = TODOS, aparato = "") =>
    `skincare:${await guardar(nombre, momento, { frecuencia: "dias", dias, aparato, modo: aparato && "Modo suave" })}:${momento}`;
  const deHoy = async () => (await almacen.cargarDia()).skincare;
  return { almacen, reloj, guardar, anadir, deHoy };
}

test("salen solo los pasos que tocan, en su orden y con producto y aparato", async () => {
  const { almacen, anadir, deHoy } = await preparar();
  const uno = await anadir("Limpieza", "manana", TODOS, "Cepillo");
  const dos = await anadir("Crema", "manana");
  await anadir("Mascarilla", "noche", [7]);
  assert.deepEqual((await deHoy()).map((paso) => paso.titulo), ["Limpieza", "Crema"]);
  assert.equal((await deHoy())[0].detalle, "Gel · Cepillo · Modo suave");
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

test("un paso de mañana y noche se configura una vez y tiene un tick en cada rutina", async () => {
  const { almacen, guardar, deHoy } = await preparar();
  const id = await guardar("Limpieza", "ambas");
  assert.deepEqual((await deHoy()).map(({ clave, momento }) => [clave, momento]), [[`skincare:${id}:manana`, "manana"], [`skincare:${id}:noche`, "noche"]]);
  await almacen.marcarRutinas(HOY, [`skincare:${id}:noche`], true);
  assert.deepEqual((await deHoy()).map(({ hora }) => hora), [null, "08:00"]);
});

test("dos veces por semana: se completa, desaparece y vuelve el lunes a cero", async () => {
  const { almacen, reloj, guardar, deHoy } = await preparar();
  const id = await guardar("Luz", "ambas", { frecuencia: "semana", veces: 2 });
  const ir = (dia) => (reloj.ahora = new Date(2027, 0, dia, 8));
  const marcar = async (dia, ...momentos) => almacen.marcarRutinas(`2027-01-${String(dia).padStart(2, "0")}`, momentos.map((uno) => `skincare:${id}:${uno}`), true);
  assert.deepEqual((await deHoy()).map(({ estaSemana, porSemana }) => [estaSemana, porSemana]), [[0, 2], [0, 2]]);
  await marcar(6, "manana", "noche");
  assert.equal((await deHoy())[0].estaSemana, 1, "mañana y noche cuentan una vez");
  ir(7); // Un día sin hacerlo no pasa nada.
  assert.equal((await deHoy())[0].estaSemana, 1);
  ir(8);
  await deHoy();
  await marcar(8, "noche");
  assert.equal((await deHoy()).find(({ momento }) => momento === "noche").estaSemana, 2);
  ir(9);
  assert.deepEqual(await deHoy(), []);
  const { semana } = await almacen.cargarEstadisticas();
  assert.deepEqual(semana.slice(-4).map(({ skincare }) => skincare), [{ hechos: 2, previstos: 2 }, { hechos: 0, previstos: 0 }, { hechos: 1, previstos: 1 }, { hechos: 0, previstos: 0 }]);
  ir(11); // Lunes.
  assert.equal((await deHoy())[0].estaSemana, 0);
});

test("ordenar una rutina no cambia el orden de la otra", async () => {
  const { almacen, guardar, deHoy } = await preparar();
  const limpieza = await guardar("Limpieza", "ambas");
  await guardar("Mascarilla", "noche");
  const crema = await guardar("Crema", "manana");
  const orden = async (momento) => (await deHoy()).filter((paso) => paso.momento === momento).map(({ titulo }) => titulo);
  await almacen.intercambiar("skincare", limpieza, crema);
  assert.deepEqual([await orden("manana"), await orden("noche")], [["Crema", "Limpieza"], ["Limpieza", "Mascarilla"]]);
});

test("la frecuencia se comprueba: días sin elegir o veces fuera de 1 a 6 no valen", async () => {
  const { guardar } = await preparar();
  for (const mas of [{ frecuencia: "dias", dias: [] }, { frecuencia: "semana" }, { frecuencia: "semana", veces: 7 }, { frecuencia: "mes" }]) {
    await assert.rejects(guardar("Luz", "noche", mas));
  }
});
