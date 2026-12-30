import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";
import { apuntarSubida, calcularMontana, compararSubida, crearSubida } from "../js/plan/montana.js";

const HOY = "2027-08-10";
const meta = (id, datos) => ({ id, titulo: id, periodo: "anual", fechaLimite: "2027-12-01", minutos: 600, hechos: 0, ...datos });
const subir = (...metas) => calcularMontana(metas, "anual", HOY);

test("sin objetivos no hay banderas ni celebración", () => {
  const montana = subir();
  assert.deepEqual([montana.avance, montana.banderas.length, montana.siguiente], [0, 0, null]);
  assert.equal(compararSubida(montana, crearSubida()).celebrar, false);
});

test("con uno, el avance son sus horas hechas y nunca pasa de la cima", () => {
  assert.equal(subir(meta("a", { hechos: 150 })).avance, 0.25);
  assert.equal(subir(meta("a", { hechos: 900 })).avance, 1);
  assert.equal(subir(meta("a")).banderas[0].posicion, 1);
});

test("con varios es la media, y las banderas van por fecha límite", () => {
  const montana = subir(meta("b", { hechos: 600 }), meta("a", { fechaLimite: "2027-09-01", hechos: 300 }), meta("c", { fechaLimite: "2027-12-31" }));
  assert.equal(montana.avance, 0.5);
  assert.deepEqual(montana.banderas.map(({ metas, conseguida }) => [metas[0].id, conseguida]), [["a", false], ["b", true], ["c", false]]);
  assert.equal(montana.siguiente, "a");
});

test("sin horas totales vale 0 o 1, según esté conseguido", () => {
  assert.equal(subir(meta("a", { minutos: 0, hechos: 500 })).avance, 0);
  assert.equal(subir(meta("a", { minutos: 0, conseguido: true })).avance, 1);
  assert.equal(subir(meta("a", { minutos: 0 }), meta("b", { hechos: 600 })).avance, 0.5);
});

test("con muchos, las banderas se agrupan sin perder ninguna y la última es la cima", () => {
  for (let cuantos = 1; cuantos <= 40; cuantos += 1) {
    const { banderas } = subir(...Array.from({ length: cuantos }, (_, indice) => meta(`m${indice}`)));
    assert.ok(banderas.length <= 5);
    assert.equal(banderas.reduce((suma, bandera) => suma + bandera.metas.length, 0), cuantos);
    assert.ok(banderas.every((bandera) => bandera.metas.length > 0));
    assert.equal(banderas.at(-1).posicion, 1);
  }
});

test("solo cuentan los del periodo actual", () => {
  const semestral = (id, fechaLimite) => meta(id, { periodo: "semestral", fechaLimite });
  const lista = [semestral("antes", "2027-06-30"), semestral("ahora", "2027-07-01"), meta("anual"), meta("pasado", { fechaLimite: "2026-12-31" })];
  assert.deepEqual(calcularMontana(lista, "semestral", HOY).ids, "ahora");
  assert.deepEqual(calcularMontana(lista, "anual", HOY).ids, "anual");
});

test("la cima se celebra una vez, y añadir una meta se explica", () => {
  const completa = subir(meta("a", { hechos: 600 }));
  let vista = crearSubida();
  assert.deepEqual(compararSubida(completa, vista), { desde: 0, esMasLarga: false, celebrar: true });
  vista = apuntarSubida(completa, vista);
  assert.deepEqual(compararSubida(completa, vista), { desde: 1, esMasLarga: false, celebrar: false });

  const conOtra = subir(meta("a", { hechos: 600 }), meta("b"));
  assert.deepEqual(compararSubida(conOtra, vista), { desde: 1, esMasLarga: true, celebrar: false });
  vista = apuntarSubida(conOtra, vista);
  // Desmarcar algo baja el avance, pero no se cuenta como una meta nueva.
  assert.equal(compararSubida(subir(meta("a"), meta("b")), vista).esMasLarga, false);
  assert.equal(compararSubida(completa, vista).celebrar, false, "la misma cima no se repite");
});

test("un objetivo conseguido deja de repartir horas y se puede volver atrás", async () => {
  const almacen = crearAlmacen(crearPersistenciaMemoria(crearDatosVacios()), () => new Date(2027, 7, 10, 10));
  await almacen.activarModulo("vision", true);
  const datos = { titulo: "Curso", periodo: "anual", fechaLimite: "2027-08-20", minutos: 600, minutosSemana: 0, prioridad: "alta" };
  const id = await almacen.guardar("objetivos", datos);
  assert.ok((await almacen.cargarObjetivo(id)).dias.length);
  await almacen.marcarObjetivo(id, true);
  await almacen.guardar("objetivos", { id, ...datos, titulo: "Curso de verano" });
  assert.equal((await almacen.cargarObjetivo(id)).dias.length, 0);
  assert.deepEqual([(await almacen.cargarMontanas()).anual.avance, (await almacen.cargarMontanas()).anual.celebrar], [1, true]);
  await almacen.verMontana("anual");
  assert.equal((await almacen.cargarMontanas()).anual.celebrar, false);
  await almacen.restaurar(await almacen.exportar());
  assert.equal((await almacen.cargarMontanas()).anual.avance, 1);
  await almacen.marcarObjetivo(id, false);
  assert.ok((await almacen.cargarObjetivo(id)).dias.length);
});
