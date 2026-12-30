import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";
import { separarGuardados, sugerirGuardados } from "../js/plan/guardados.js";

const HOY = "2026-11-06"; // otoño
const abrir = () => crearAlmacen(crearPersistenciaMemoria(crearDatosVacios()), () => new Date(2026, 10, 6, 10));
const sitio = (id, estaciones = [], mas = {}) => ({ id, tipo: "sitio", estaciones, fecha: "", ...mas });
const plan = (id, fecha) => ({ id, tipo: "plan", estaciones: [], fecha });
const ids = (lista) => lista.map(({ id }) => id);

test("sugiere los planes de siete días y los sitios de la estación", () => {
  const guardados = [plan("lejos", "2026-11-14"), plan("septimo", "2026-11-13"), plan("hoy", HOY), plan("pasado", "2026-11-05"), sitio("otono", ["otono"]), sitio("verano", ["verano"]), sitio("siempre"), sitio("ido", [], { visitado: true })];
  const { planes, sitios } = sugerirGuardados(guardados, HOY);
  assert.deepEqual([ids(planes), ids(sitios)], [["hoy", "septimo"], ["otono", "siempre"]]);
  assert.deepEqual(ids(separarGuardados(guardados, HOY).archivados), ["pasado", "ido"]);
});

test("solo admite enlaces http y https", async () => {
  const almacen = abrir();
  const base = { titulo: "Sitio", tipo: "sitio", estaciones: [], fecha: "", zona: "", lugar: "" };
  for (const enlace of ["javascript:alert(1)", "data:text/html,hola", "ftp://ejemplo.com"]) await assert.rejects(almacen.guardar("guardados", { ...base, enlace }), enlace);
  await almacen.guardar("guardados", { ...base, enlace: "https://ejemplo.com/sitio" });
  assert.equal((await almacen.listar("guardados")).length, 1);
});

test("«Me apetece» crea la cita, enciende el calendario y, si la cita se borra, se puede repetir", async () => {
  const almacen = abrir();
  const id = await almacen.guardar("guardados", { titulo: "Feria", enlace: "https://ejemplo.com", tipo: "plan", estaciones: [], fecha: "2026-11-08", zona: "", lugar: "Plaza" });
  await almacen.pasarACalendario(id, { titulo: "Feria", fecha: "2026-11-08", hora: "", tipo: "otro", nota: "" });
  assert.ok((await almacen.cargarMenu()).has("calendario"));
  const [cita] = await almacen.listar("citas");
  assert.equal((await almacen.listar("guardados"))[0].citaId, cita.id);
  await almacen.borrar("citas", cita.id);
  assert.equal((await almacen.listar("guardados"))[0].citaId, undefined);
});

test("la compra: añadir, comprar, volver a necesitar y deshacer", async () => {
  const almacen = abrir();
  const lista = async () => (await almacen.listar("compra")).map(({ nombre, estado }) => [nombre, estado]);
  const deshacer = await almacen.anadirCompra("Pan");
  assert.deepEqual(await lista(), [["Pan", "falta"]]);
  const [{ id }] = await almacen.listar("compra");
  await almacen.ponerCompra(id, "hay");
  await almacen.anadirCompra("pan"); // El mismo producto no se repite.
  assert.deepEqual(await lista(), [["Pan", "falta"]]);
  await assert.rejects(almacen.ponerCompra(id, "otro"));
  await deshacer();
  assert.deepEqual(await lista(), []);
});
