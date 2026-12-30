import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";
import { cambiarMes, crearSemanas } from "../js/plan/calendario.js";

const CITA = { titulo: "Taller", fecha: "2027-01-06", hora: "10:30", tipo: "otro", nota: "" };

async function preparar() {
  const reloj = { ahora: new Date(2027, 0, 6, 12) };
  const almacen = crearAlmacen(crearPersistenciaMemoria(crearDatosVacios()), () => reloj.ahora);
  await almacen.activarModulo("calendario", true);
  return { almacen, reloj };
}

test("el mes empieza en lunes y tiene todos sus días una sola vez", () => {
  // Enero de 2027 empieza en viernes.
  const enero = crearSemanas("2027-01-20");
  assert.deepEqual(enero[0], [null, null, null, null, "2027-01-01", "2027-01-02", "2027-01-03"]);
  assert.equal(enero.flat().filter(Boolean).length, 31);
  // Febrero de 2027 empieza en lunes y ocupa cuatro semanas justas.
  const febrero = crearSemanas("2027-02-10");
  assert.equal(febrero.length, 4);
  assert.equal(febrero.flat().includes(null), false);
  assert.equal(crearSemanas("2028-02-01").flat().filter(Boolean).at(-1), "2028-02-29");
  // Meses con cambio de hora en España.
  for (const mes of ["2027-03-01", "2027-10-01"]) assert.equal(new Set(crearSemanas(mes).flat().filter(Boolean)).size, 31);
});

test("cambiar de mes funciona al cambiar de año y desde el día 31", () => {
  assert.equal(cambiarMes("2026-12-31", 1), "2027-01-01");
  assert.equal(cambiarMes("2027-01-31", 1), "2027-02-01");
  assert.equal(cambiarMes("2027-01-05", -1), "2026-12-01");
});

test("Hoy muestra las citas del día por hora, solo con el módulo activo", async () => {
  const { almacen } = await preparar();
  await almacen.guardar("citas", CITA);
  await almacen.guardar("citas", { ...CITA, titulo: "Pronto", hora: "08:00" });
  await almacen.guardar("citas", { ...CITA, titulo: "Sin hora", hora: "" });
  await almacen.guardar("citas", { ...CITA, titulo: "Mañana", fecha: "2027-01-07" });
  const titulos = async () => (await almacen.cargarDia()).citas.map((cita) => cita.titulo);
  assert.deepEqual(await titulos(), ["Sin hora", "Pronto", "Taller"]);
  await almacen.activarModulo("calendario", false);
  assert.deepEqual(await titulos(), []);
  assert.deepEqual((await almacen.cargarSemana()).citas, []);
});

test("Semana muestra las cinco próximas, sin las pasadas", async () => {
  const { almacen } = await preparar();
  for (const dia of ["05", "20", "06", "09", "08", "07", "31"]) {
    await almacen.guardar("citas", { ...CITA, fecha: `2027-01-${dia}` });
  }
  const dias = (await almacen.cargarSemana()).citas.map((cita) => cita.fecha.slice(8));
  assert.deepEqual(dias, ["06", "07", "08", "09", "20"]);
});

test("la app no mueve las citas ni las cuenta como horas", async () => {
  const { almacen, reloj } = await preparar();
  await almacen.guardar("citas", CITA);
  reloj.ahora = new Date(2027, 0, 9, 12);
  await almacen.cargarDia();
  assert.equal((await almacen.listar("citas"))[0].fecha, "2027-01-06");
  assert.equal(await almacen.cargarEstadisticas(), null);
});

test("rechaza citas no válidas", async () => {
  const { almacen } = await preparar();
  for (const cambio of [{ titulo: " " }, { fecha: "2027-02-30" }, { hora: "25:00" }, { hora: "9:00" }, { tipo: "x" }]) {
    await assert.rejects(almacen.guardar("citas", { ...CITA, ...cambio }));
  }
  assert.equal((await almacen.listar("citas")).length, 0);
});
