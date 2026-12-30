import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { leerCopia } from "../js/datos/copia.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";
import { patronEnergia, resumirEnergia } from "../js/plan/energia.js";
import { diaSemana, sumarDias } from "../js/plan/fechas.js";
import { repartir } from "../js/plan/reparto.js";

const HOY = "2027-01-06"; // miércoles
const dia = (numero) => `2027-01-${String(numero).padStart(2, "0")}`;

/** Energía de los últimos días. `niveles`: por día de la semana; los demás, 3. */
function crearEnergia(dias, niveles = {}) {
  return Object.fromEntries(
    Array.from({ length: dias }, (_, indice) => sumarDias(HOY, -indice)).map((clave) => [clave, niveles[diaSemana(clave)] ?? 3]),
  );
}
function crearDatos({ maximo = 240, objetivos = [], tareas = [], energia = {} }) {
  return {
    ...crearDatosVacios(),
    preferencias: { ...crearDatosVacios().preferencias, maximoDiario: maximo, modulos: ["plan", "vision", "energia"] },
    energia,
    objetivos: objetivos.map((objetivo, indice) => ({
      id: `o${indice + 1}`, titulo: `Objetivo ${indice + 1}`, periodo: "mensual", prioridad: "media",
      fechaLimite: dia(19), minutos: 0, minutosSemana: 0, exigente: true, ...objetivo,
    })),
    tareas: tareas.map((tarea, indice) => ({
      id: `t${indice + 1}`, titulo: `Tarea ${indice + 1}`, fecha: HOY, minutos: 60, objetivoId: null, exigente: true, hecha: false, ...tarea,
    })),
  };
}
const abrir = (opciones) => {
  const reloj = { ahora: new Date(2027, 0, 6, 10) };
  return { reloj, almacen: crearAlmacen(crearPersistenciaMemoria(crearDatos(opciones)), () => reloj.ahora) };
};
const minutosEn = (datos, cumple) =>
  [...repartir(datos, HOY).porDia]
    .filter(([fecha]) => cumple(diaSemana(fecha)))
    .reduce((suma, [, bloques]) => suma + bloques.reduce((total, bloque) => total + bloque.minutos, 0), 0);

const MARTES_ALTO = { 2: 5, 5: 1 };

test("con pocos datos no hay patrón y el reparto no cambia", () => {
  const sinEnergia = crearDatos({ objetivos: [{ minutos: 600 }] });
  const con = (energia) => crearDatos({ objetivos: [{ minutos: 600 }], energia });
  assert.equal(resumirEnergia(sinEnergia, HOY), null);
  assert.equal(resumirEnergia(con(crearEnergia(27, MARTES_ALTO)), HOY).medias, null); // Falta un día para 4 semanas.
  const pocosLunes = crearEnergia(60, MARTES_ALTO);
  for (const clave of Object.keys(pocosLunes).filter((una) => diaSemana(una) === 1).slice(2)) delete pocosLunes[clave];
  assert.equal(resumirEnergia(con(pocosLunes), HOY).medias, null);
  assert.deepEqual(repartir(con(crearEnergia(27, MARTES_ALTO)), HOY), repartir(sinEnergia, HOY));
});

test("con 4 semanas calcula la media y qué días son altos y bajos", () => {
  const { medias, altos, bajos } = resumirEnergia(crearDatos({ energia: crearEnergia(28, MARTES_ALTO) }), HOY);
  assert.deepEqual(medias.map(({ media }) => media), [3, 5, 3, 3, 1, 3, 3]);
  assert.deepEqual([altos, bajos], [[2], [5]]);
  assert.equal(patronEnergia(crearDatos({ energia: crearEnergia(28) }), HOY), null); // Todos los días iguales.
});

test("lo exigente va a los días altos y lo ligero, a los bajos", () => {
  const energia = crearEnergia(28, MARTES_ALTO);
  const exigente = crearDatos({ energia, objetivos: [{ minutos: 720 }] });
  assert.equal(minutosEn(exigente, (uno) => uno === 5), 0);
  assert.ok(minutosEn(exigente, (uno) => uno === 2) > minutosEn(exigente, (uno) => uno === 4));
  const ligero = crearDatos({ energia, objetivos: [{ minutos: 720, exigente: false }] });
  assert.equal(minutosEn(ligero, (uno) => uno === 2), 0);
  assert.ok(minutosEn(ligero, (uno) => uno === 5) > minutosEn(ligero, (uno) => uno === 4));
});

test("la fecha límite manda: si hace falta, usa también los días bajos", () => {
  const datos = crearDatos({ energia: crearEnergia(28, MARTES_ALTO), maximo: 60, objetivos: [{ minutos: 180, fechaLimite: dia(8) }] });
  assert.equal(minutosEn(datos, (uno) => uno === 5), 60);
  assert.equal(repartir(datos, HOY).falta.get("o1"), 0);
});

test("sin el módulo de energía no se usa el patrón", () => {
  const datos = crearDatos({ energia: crearEnergia(28, MARTES_ALTO), objetivos: [{ minutos: 720 }] });
  datos.preferencias.modulos = ["plan", "vision"];
  assert.ok(minutosEn(datos, (uno) => uno === 5) > 0);
});

test("marcar poca energía no cambia el día: solo permite aligerarlo", async () => {
  const { almacen } = abrir({ tareas: [{}], objetivos: [{ minutos: 600 }] });
  const antes = await almacen.cargarDia();
  await almacen.guardarEnergia(HOY, 1);
  const despues = await almacen.cargarDia();
  assert.deepEqual([despues.tareas, despues.actividades], [antes.tareas, antes.actividades]);
  assert.deepEqual([despues.aligerar, despues.aligerado], ["si", null]);
});

test("aligerar mueve solo lo exigente sin hacer, y se puede deshacer", async () => {
  const tareas = [{}, { exigente: false }, { hecha: true }];
  const { almacen } = abrir({ maximo: 360, tareas, objetivos: [{ minutos: 600 }, { minutos: 600, exigente: false }] });
  const antes = await almacen.cargarDia();
  await almacen.aligerarDia();
  const { tareas: hoy, actividades, aligerado, aligerar } = await almacen.cargarDia();
  assert.deepEqual(hoy.map(({ id }) => id), ["t2", "t3"]);
  assert.deepEqual(actividades.map(({ objetivoId }) => objetivoId), ["o2"]);
  assert.equal(aligerado.movidas[0].partes[0].fecha, dia(7));
  assert.deepEqual(aligerado.objetivos.map(({ titulo }) => titulo), ["Objetivo 1"]);
  assert.equal(aligerar, null);
  assert.equal((await almacen.cargarObjetivo("o1")).falta, 0);

  await almacen.deshacerAligerado();
  const vuelta = await almacen.cargarDia();
  assert.deepEqual([vuelta.tareas, vuelta.actividades, vuelta.aligerado], [antes.tareas, antes.actividades, null]);
});

test("aligerar no retrasa un objetivo que va justo", async () => {
  const { almacen } = abrir({ maximo: 60, objetivos: [{ minutos: 180, fechaLimite: dia(8) }] });
  const antes = await almacen.cargarDia();
  assert.equal(antes.aligerar, "no");
  await assert.rejects(almacen.aligerarDia());
  assert.deepEqual((await almacen.cargarDia()).actividades, antes.actividades);
});

test("aceptar quita el aviso, pero el día sigue aligerado; mañana se reparte normal", async () => {
  const { almacen, reloj } = abrir({ objetivos: [{ minutos: 600 }] });
  await almacen.cargarDia();
  await almacen.aligerarDia();
  await almacen.aceptarAligerado();
  const { aligerado, actividades } = await almacen.cargarDia();
  assert.deepEqual([aligerado, actividades], [null, []]);
  reloj.ahora = new Date(2027, 0, 7, 9);
  assert.equal((await almacen.cargarDia()).actividades.length, 1);
});

test("deshacer lo aligerado no deshace la recolocación de la mañana", async () => {
  const { almacen } = abrir({ tareas: [{ fecha: dia(5) }] });
  assert.equal((await almacen.cargarDia()).movidas.length, 1);
  await almacen.aligerarDia();
  const medio = await almacen.cargarDia();
  assert.deepEqual([medio.movidas.length, medio.aligerado.movidas.length], [0, 1]);
  await almacen.deshacerAligerado();
  const { tareas, movidas } = await almacen.cargarDia();
  assert.deepEqual([tareas.length, movidas.length], [1, 1]);
});

test("las copias antiguas, sin la casilla, cuentan como ligeras", async () => {
  const { almacen } = abrir({ tareas: [{}] });
  const datos = JSON.parse(await almacen.exportar());
  delete datos.tareas[0].exigente;
  delete datos.aligerado;
  assert.equal(leerCopia(JSON.stringify(datos), crearDatosVacios()).tareas[0].exigente, false);
  datos.tareas[0].exigente = "sí";
  assert.throws(() => leerCopia(JSON.stringify(datos), crearDatosVacios()));
});
