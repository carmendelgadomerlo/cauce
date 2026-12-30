import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { leerCopia } from "../js/datos/copia.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";
import { repartir } from "../js/plan/reparto.js";

// Miércoles 6 de enero de 2027.
const HOY = "2027-01-06";
const dia = (numero) => `2027-01-${String(numero).padStart(2, "0")}`;

function crearDatos({ maximo = 240, objetivos = [], tareas = [], ...resto }) {
  return {
    ...crearDatosVacios(),
    preferencias: { ...crearDatosVacios().preferencias, maximoDiario: maximo, modulos: ["plan", "vision", "deporte"] },
    objetivos: objetivos.map((objetivo, indice) => ({
      id: `o${indice + 1}`, titulo: `Objetivo ${indice + 1}`, periodo: "mensual", prioridad: "media",
      fechaLimite: dia(15), minutos: 0, minutosSemana: 0, ...objetivo,
    })),
    tareas: tareas.map((tarea, indice) => ({
      id: `t${indice + 1}`, titulo: "Tarea", fecha: HOY, minutos: 60, objetivoId: null, hecha: false, ...tarea,
    })),
    ...resto,
  };
}
const plan = (datos, hoy = HOY) => {
  const { porDia, falta } = repartir(datos, hoy);
  const de = (id) =>
    Object.fromEntries(
      [...porDia].flatMap(([fecha, bloques]) =>
        bloques.filter((bloque) => bloque.objetivoId === id).map((bloque) => [Number(fecha.slice(8)), bloque.minutos]),
      ),
    );
  return { de, falta: (id) => falta.get(id), porDia };
};
const total = (dias) => Object.values(dias).reduce((suma, minutos) => suma + minutos, 0);

test("reparte parejo: 10 h en 10 días son 1 h al día", () => {
  const { de, falta } = plan(crearDatos({ objetivos: [{ minutos: 600 }] }));
  const dias = de("o1");
  assert.equal(Object.keys(dias).length, 10);
  assert.ok(Object.values(dias).every((minutos) => minutos === 60));
  assert.equal(falta("o1"), 0);
});

test("respeta el máximo diario y pasa lo que no cabe a otro día", () => {
  const { de, falta } = plan(crearDatos({ maximo: 120, objetivos: [{ minutos: 600 }], tareas: [{ fecha: dia(12), minutos: 90 }] }));
  assert.equal(de("o1")[12], 30);
  assert.equal(total(de("o1")), 600);
  assert.equal(falta("o1"), 0);
});

test("cuenta con el deporte de cada día", () => {
  const deporte = [{ id: "d", tipo: "yoga", nota: "", dias: [4], minutos: 60 }];
  const { de } = plan(crearDatos({ maximo: 60, deporte, objetivos: [{ minutos: 120, fechaLimite: dia(8) }] }));
  assert.deepEqual(de("o1"), { 6: 60, 8: 60 }); // El jueves 7 está lleno.
});

test("si no cabe, dice cuánto falta y nunca se pasa del máximo", () => {
  const { de, falta } = plan(crearDatos({ maximo: 60, objetivos: [{ minutos: 300, fechaLimite: dia(8) }] }));
  assert.deepEqual(de("o1"), { 6: 60, 7: 60, 8: 60 });
  assert.equal(falta("o1"), 120);
});

test("si compiten: primero la fecha límite, luego la prioridad y luego la antigüedad", () => {
  const objetivos = [
    { minutos: 60, fechaLimite: dia(7), prioridad: "alta" },
    { minutos: 60, fechaLimite: HOY, prioridad: "baja" },
    { minutos: 60, fechaLimite: dia(7), prioridad: "media" },
    { minutos: 60, fechaLimite: dia(7), prioridad: "media" },
  ];
  const { de, falta } = plan(crearDatos({ maximo: 60, objetivos }));
  assert.deepEqual(de("o2"), { 6: 60 });
  assert.deepEqual(de("o1"), { 7: 60 });
  assert.equal(falta("o3"), 60);
  const { falta: conSitio } = plan(crearDatos({ maximo: 90, objetivos }));
  assert.deepEqual([conSitio("o1"), conSitio("o3"), conSitio("o4")], [0, 0, 60]);
});

test("no hay bloques de menos de 30 minutos, salvo que solo quede eso", () => {
  const { de } = plan(crearDatos({ objetivos: [{ minutos: 75 }] }));
  assert.deepEqual(de("o1"), { 6: 45, 7: 30 });
  assert.deepEqual(plan(crearDatos({ objetivos: [{ minutos: 15 }] })).de("o1"), { 6: 15 });
});

test("las tareas propias del objetivo cuentan como parte de sus horas", () => {
  const tareas = [
    { objetivoId: "o1", fecha: dia(4), hecha: true },
    { objetivoId: "o1", fecha: dia(9) },
    { objetivoId: "o1", fecha: dia(5) }, // Atrasada y sin hacer: sus horas siguen faltando.
  ];
  assert.equal(total(plan(crearDatos({ objetivos: [{ minutos: 600 }], tareas })).de("o1")), 480);
});

test("sin horas, terminado, vencido o con el módulo apagado, no reparte nada", () => {
  const vacio = (datos) => assert.equal(plan(datos).porDia.size, 0);
  vacio(crearDatos({ objetivos: [{}] }));
  vacio(crearDatos({ objetivos: [{ minutos: 60 }], tareas: [{ objetivoId: "o1", hecha: true }] }));
  const vencido = crearDatos({ objetivos: [{ minutos: 60, fechaLimite: dia(5) }] });
  vacio(vencido);
  const apagado = crearDatos({ objetivos: [{ minutos: 60 }] });
  apagado.preferencias.modulos = ["plan"];
  vacio(apagado);
});

test("horas por semana: reparte cada semana su parte", () => {
  const datos = crearDatos({ objetivos: [{ minutosSemana: 420, semanalDesde: dia(4), fechaLimite: dia(20) }] });
  const dias = plan(datos).de("o1");
  assert.equal(total(Object.fromEntries(Object.entries(dias).filter(([n]) => n <= 10))), 420);
  assert.equal(total(Object.fromEntries(Object.entries(dias).filter(([n]) => n >= 11 && n <= 17))), 420);
  // La última semana solo tiene tres días: 420 × 3 / 7.
  assert.equal(total(Object.fromEntries(Object.entries(dias).filter(([n]) => n >= 18))), 180);
});

test("horas por semana: si empieza a media semana, pide solo su parte", () => {
  const datos = crearDatos({ objetivos: [{ minutosSemana: 420, semanalDesde: dia(10), fechaLimite: dia(31) }] });
  assert.equal(plan(datos, dia(10)).de("o1")[10], 60);
});

test("horas por semana: lo no hecho no pasa a la semana siguiente", () => {
  const datos = crearDatos({ objetivos: [{ minutosSemana: 420, semanalDesde: dia(4), fechaLimite: dia(31) }] });
  const dias = plan(datos, dia(11)).de("o1");
  assert.equal(total(Object.fromEntries(Object.entries(dias).filter(([n]) => n <= 17))), 420);
});

test("una fecha límite muy lejana se calcula rápido", () => {
  const inicio = performance.now();
  repartir(crearDatos({ objetivos: [{ minutos: 300000, fechaLimite: "2099-12-31" }, { minutosSemana: 300, fechaLimite: "2099-12-31" }] }), HOY);
  assert.ok(performance.now() - inicio < 1000);
});

// --- Con el almacén

async function preparar() {
  const reloj = { ahora: new Date(2027, 0, 6, 10) };
  const almacen = crearAlmacen(crearPersistenciaMemoria(crearDatosVacios()), () => reloj.ahora);
  await almacen.activarModulo("vision", true);
  const guardar = (cambio) =>
    almacen.guardar("objetivos", {
      titulo: "Curso", periodo: "anual", fechaLimite: dia(15), minutos: 0, minutosSemana: 0, prioridad: "alta", ...cambio,
    });
  return { almacen, reloj, guardar };
}

test("el bloque de hoy no cambia al marcarlo ni al volver a abrir", async () => {
  const { almacen, guardar } = await preparar();
  const id = await guardar({ minutos: 600 });
  const [bloque] = (await almacen.cargarDia()).actividades;
  assert.equal(bloque.minutos, 60);
  await almacen.marcarActividad(HOY, bloque.clave, true);
  for (let vez = 0; vez < 3; vez += 1) {
    const { actividades } = await almacen.cargarDia();
    assert.deepEqual(actividades.map(({ minutos, hecha }) => [minutos, hecha]), [[60, true]]);
  }
  const objetivo = await almacen.cargarObjetivo(id);
  assert.equal(objetivo.hechos, 60);
  assert.equal(objetivo.dias.length, 9);
  assert.equal(objetivo.dias[0].fecha, dia(7));
});

test("lo no hecho se reparte de nuevo, sin duplicarse, tras varios días sin abrir", async () => {
  const { almacen, reloj, guardar } = await preparar();
  const id = await guardar({ minutos: 600 });
  await almacen.cargarDia();
  reloj.ahora = new Date(2027, 0, 11, 9);
  await almacen.cargarDia();
  await almacen.cargarDia();
  const { dias, falta } = await almacen.cargarObjetivo(id);
  assert.deepEqual(dias.map(({ minutos }) => minutos), [120, 120, 120, 120, 120]);
  assert.equal(falta, 0);
});

test("Semana suma los bloques en su objetivo", async () => {
  const { almacen, guardar } = await preparar();
  await guardar({ minutos: 600 });
  const { objetivos, sinObjetivo } = await almacen.cargarSemana();
  assert.equal(objetivos[0].minutos, 300); // De miércoles a domingo.
  assert.equal(sinObjetivo.minutos, 0);
});

test("las horas por semana cuentan desde que se ponen y no se mezclan con las totales", async () => {
  const { almacen, reloj, guardar } = await preparar();
  await assert.rejects(guardar({ minutos: 60, minutosSemana: 60 }), /no las dos/);
  const id = await guardar({});
  reloj.ahora = new Date(2027, 0, 9, 9); // sábado
  const datos = { id, titulo: "Curso", periodo: "anual", fechaLimite: dia(31), minutos: 0, prioridad: "alta" };
  await almacen.guardar("objetivos", { ...datos, minutosSemana: 420 });
  assert.deepEqual((await almacen.cargarObjetivo(id)).semana, { minutos: 120, hechos: 0 });
  reloj.ahora = new Date(2027, 0, 13, 9);
  await almacen.guardar("objetivos", { ...datos, minutosSemana: 840 });
  assert.equal((await almacen.cargarObjetivo(id)).semana.minutos, 840);
});

test("la copia conserva los bloques y las horas por semana", async () => {
  const { almacen, guardar } = await preparar();
  await guardar({ minutosSemana: 420 });
  const [bloque] = (await almacen.cargarDia()).actividades;
  await almacen.marcarActividad(HOY, bloque.clave, true);
  const copia = await almacen.exportar();
  const texto = typeof copia === "string" ? copia : JSON.stringify(copia);
  const datos = leerCopia(texto, crearDatosVacios());
  assert.equal(datos.objetivos[0].semanalDesde, HOY);
  assert.equal(datos.actividades[HOY][0].objetivoId, datos.objetivos[0].id);
  assert.equal(datos.actividades[HOY][0].hecha, true);
});
