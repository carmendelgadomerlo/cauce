import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearDatosDemo, crearPersistenciaMemoria } from "../js/datos/demo.js";
import { FRASES } from "../js/modulos/frases.js";
import { semanasEntre, ultimoMedioAnio } from "../js/plan/animo.js";
import { crearAgenda } from "../js/plan/calendario.js";
import { MODULOS, ZONAS } from "../js/modulos/catalogo.js";
import { saludar } from "../js/plan/saludo.js";

function preparar(datos = crearDatosVacios()) {
  const reloj = { ahora: new Date(2027, 0, 6, 10) };
  return { reloj, almacen: crearAlmacen(crearPersistenciaMemoria(datos), () => reloj.ahora) };
}
const avanzar = (reloj, dias = 1) => {
  reloj.ahora = new Date(reloj.ahora.getFullYear(), reloj.ahora.getMonth(), reloj.ahora.getDate() + dias, 10);
};

test("el saludo cambia con la hora y no necesita nombre", () => {
  const a = (hora, minutos = 0) => saludar(new Date(2027, 0, 6, hora, minutos), "");
  assert.deepEqual([a(5, 59), a(6), a(12, 59), a(13), a(20, 59), a(21), a(0)],
    ["Buenas noches", "Buenos días", "Buenos días", "Buenas tardes", "Buenas tardes", "Buenas noches", "Buenas noches"]);
  assert.equal(saludar(new Date(2027, 0, 6, 9), "Lucía"), "Buenos días, Lucía");
});

test("la frase es la misma todo el día y no se repite hasta agotar la lista", async () => {
  const { almacen, reloj } = preparar();
  const ids = [];
  for (let dia = 0; dia < FRASES.length * 2; dia += 1) {
    const { id } = (await almacen.cargarDia()).frase;
    reloj.ahora.setHours(23);
    assert.equal((await almacen.cargarDia()).frase.id, id);
    ids.push(id);
    avanzar(reloj);
  }
  for (const vuelta of [ids.slice(0, FRASES.length), ids.slice(FRASES.length)]) assert.ok(new Set(vuelta).size >= FRASES.length - 1);
  assert.equal(new Set(ids.slice(0, FRASES.length)).size, FRASES.length);
  assert.ok(ids.every((id, indice) => id !== ids[indice - 1]));
});

test("se pueden usar solo las propias, ambas o ninguna, y borrar la de hoy", async () => {
  const { almacen } = preparar();
  await almacen.elegirFrases("mias");
  assert.equal((await almacen.cargarDia()).frase, null);
  const id = await almacen.guardar("frases", { texto: "Una frase inventada", autor: "" });
  assert.equal((await almacen.cargarDia()).frase.texto, "Una frase inventada");
  await almacen.borrar("frases", id);
  assert.equal((await almacen.cargarDia()).frase, null);
  await almacen.elegirFrases("cauce");
  assert.ok((await almacen.cargarDia()).frase.texto);
  await almacen.elegirFrases("ninguna");
  assert.equal((await almacen.cargarDia()).frase, null);
  await assert.rejects(almacen.elegirFrases("otra"));
});

test("las tarjetas siguen el orden elegido y solo salen las de módulos activos", async () => {
  const { almacen } = preparar();
  assert.deepEqual((await almacen.cargarDia()).tarjetas, []);
  for (const id of ["libros", "agua", "energia"]) await almacen.activarModulo(id, true);
  assert.deepEqual((await almacen.cargarDia()).tarjetas, ["energia", "agua", "libros"]);
  await almacen.moverTarjeta("libros", "energia");
  await almacen.activarModulo("agua", false);
  assert.deepEqual((await almacen.cargarDia()).tarjetas, ["libros", "energia"]);
  await almacen.activarModulo("agua", true);
  assert.deepEqual((await almacen.cargarDia()).tarjetas, ["libros", "agua", "energia"]);
});

test("cada tarjeta de Inicio tiene su sitio, y solo uno", () => {
  assert.deepEqual(ZONAS.flatMap(({ modulos }) => modulos).sort(), MODULOS.filter(({ tarjeta }) => tarjeta).map(({ id }) => id).sort());
});

test("una cita hecha vuelve a estar por hacer si cambia de día", async () => {
  const { almacen } = preparar();
  const id = await almacen.guardar("citas", { titulo: "Cita", fecha: "2027-01-06", hora: null, tipo: "otro", nota: "" });
  await almacen.marcarCita(id, true);
  const [cita] = await almacen.listar("citas");
  await almacen.guardar("citas", { ...cita, nota: "x" });
  assert.equal((await almacen.listar("citas"))[0].hecha, true);
  const otro = preparar().almacen;
  await otro.restaurar(await almacen.exportar());
  assert.equal((await otro.listar("citas"))[0].hecha, true);
  await almacen.guardar("citas", { ...cita, fecha: "2027-01-07" });
  assert.equal((await almacen.listar("citas"))[0].hecha, undefined);
});

test("un vaso más, y ninguno cuando ya están todos", async () => {
  const { almacen } = preparar();
  await almacen.activarModulo("agua", true);
  await almacen.guardarObjetivoAgua(2);
  const { fecha } = await almacen.cargarDia();
  assert.deepEqual([await almacen.sumarVaso(fecha), await almacen.sumarVaso(fecha), await almacen.sumarVaso(fecha)], [0, 1, null]);
  assert.deepEqual((await almacen.cargarDia()).vasos, [true, true]);
  // Quitar vacía siempre el último lleno.
  assert.deepEqual([await almacen.quitarVaso(fecha), await almacen.quitarVaso(fecha), await almacen.quitarVaso(fecha)], [1, 0, null]);
});

test("la cuadrícula va de lunes a domingo y cambia bien de año", () => {
  const semanas = semanasEntre("2027-01-01", "2027-12-31"); // El 1 de enero de 2027 es viernes.
  assert.deepEqual(semanas[0], [null, null, null, null, "2027-01-01", "2027-01-02", "2027-01-03"]);
  assert.equal(semanas.flat().filter(Boolean).length, 365);
  const medio = ultimoMedioAnio("2027-01-06");
  assert.deepEqual([medio.length, medio.at(-1).indexOf("2027-01-06"), medio.at(-1)[3]], [26, 2, null]);
});

test("la agenda pone los huecos entre citas y las que no tienen hora, arriba", () => {
  const cita = (titulo, hora) => ({ titulo, hora });
  const { todoElDia, conHora } = crearAgenda([cita("a", null), cita("b", "10:30"), cita("c", "11:00"), cita("d", "18:00")]);
  assert.deepEqual(todoElDia.map(({ titulo }) => titulo), ["a"]);
  assert.deepEqual(conHora.map(({ cita: una, libreHasta }) => [una.titulo, libreHasta]), [["b", null], ["c", "18:00"], ["d", null]]);
});

test("Inicio funciona con todos los módulos, con ninguno y sin datos", async () => {
  const { almacen: demo } = preparar(crearDatosDemo(new Date(2027, 0, 6, 10)));
  const dia = await demo.cargarDia();
  assert.deepEqual([dia.nombre, dia.tarjetas.length, dia.recordatorios.hoy.length, dia.recordatorios.proximos.length, dia.sinConfigurar.length], ["Lucía", 8, 1, 4, 0]);
  const vacio = await preparar().almacen.cargarDia();
  assert.deepEqual([vacio.tarjetas.length, vacio.montana, vacio.dias, vacio.libros.length], [0, null, null, 0]);
});
