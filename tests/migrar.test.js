import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";
import { crearPersistenciaLocal } from "../js/datos/local.js";

const AHORA = () => new Date(2027, 0, 6, 10);
const HOY = "2027-01-06";
// Copias hechas con las versiones anteriores de la app, con sus datos inventados.
const leer = (version) => readFileSync(new URL(`datos/version-${version}.json`, import.meta.url), "utf8").trim();
const ANTIGUAS = [1, 2, 3, 4, 5, 6].map((version) => ({ version, texto: leer(version) }));

function crearGuardado(texto) {
  const mapa = new Map([["cauce:datos", texto]]);
  return { mapa, getItem: (clave) => mapa.get(clave) ?? null, setItem: (clave, valor) => mapa.set(clave, valor) };
}
const abrir = (guardado) => crearAlmacen(crearPersistenciaLocal(guardado), AHORA);

/** Todo lo que había antes tiene que seguir igual, aunque haya campos de más. */
function contiene(actual, antiguo, ruta = "") {
  if (antiguo === null || typeof antiguo !== "object") return assert.equal(actual, antiguo, ruta);
  if (Array.isArray(antiguo)) assert.equal(actual.length, antiguo.length, ruta);
  for (const clave of Object.keys(antiguo)) contiene(actual[clave], antiguo[clave], `${ruta}.${clave}`);
}

/** Lo antiguo, salvo lo que cambia de forma a propósito, que se comprueba aparte. */
function sinCambios(texto) {
  const { version, suplementos, skincare, renovaciones, rutinas, preferencias, recolocacion, aligerado, tablero, ...resto } = JSON.parse(texto);
  const { modulos, orden, ...otras } = preferencias;
  return { ...resto, preferencias: otras };
}
function comprobar(datos, texto) {
  const antes = JSON.parse(texto);
  contiene(datos, sinCambios(texto));
  // Del tablero solo cambia la composición: las piezas siguen todas, igual y en su orden, con una etiqueta más.
  assert.deepEqual(Object.keys(datos.tablero), Object.keys(antes.tablero ?? {}));
  for (const [clave, { piezas }] of Object.entries(antes.tablero ?? {})) {
    assert.deepEqual(Object.keys(datos.tablero[clave]), ["semilla", "piezas"]);
    // Desde la 6, las etiquetas y la composición ya estaban: no se rehacen.
    if (antes.version >= 6) assert.deepEqual(datos.tablero[clave], antes.tablero[clave]);
    else assert.deepEqual(datos.tablero[clave].piezas.map(({ etiqueta, ...pieza }) => pieza), piezas, clave);
    for (const { tipo, texto, etiqueta } of datos.tablero[clave].piezas) assert.equal(Boolean(etiqueta), tipo === "foto" && Boolean(texto), texto);
  }
  if (antes.version >= 4) {
    for (const lista of ["suplementos", "skincare", "renovaciones", "rutinas"]) contiene(datos[lista], antes[lista], lista);
    assert.deepEqual(datos.animo, antes.animo);
    return;
  }
  // Cada suplemento conserva su momento, ahora como su única toma.
  assert.deepEqual(datos.suplementos.map(({ nombre, dias, nota, tomas }) => [nombre, dias, nota, tomas]),
    antes.suplementos.map(({ nombre, dias, nota, momento, tomas }) => [nombre, dias, nota, tomas ?? [{ id: "1", momento, hora: null }]]));
  // De los recordatorios solo cambia la antelación: queda la mayor o, si no había, siete días.
  contiene(datos.renovaciones, (antes.renovaciones ?? []).map(({ avisos, ...una }) => ({ ...una, antelacion: String(avisos.length ? Math.max(...avisos) : 7) })));
  assert.ok(datos.renovaciones.every(({ avisos }) => avisos === undefined));
  // Las respuestas de «Tus días» quedan como elegidas a mano.
  assert.deepEqual(datos.animo, antes.animo ?? {});
  // Los pasos de skincare no se juntan ni cambian de rutina o de días.
  assert.deepEqual(datos.skincare.map(({ id, nombre, producto, aparato, momento, dias, modo }) => [id, nombre, producto, aparato, momento, dias, modo]),
    antes.skincare.map(({ id, nombre, producto, aparato, momento, dias }) => [id, nombre, producto, aparato, momento, dias, ""]));
  assert.ok(datos.skincare.every(({ frecuencia, dias }) => frecuencia === (dias.length === 7 ? "diaria" : "dias")));
  // Y cada registro, su hora.
  for (const [dia, lista] of Object.entries(antes.rutinas)) {
    assert.deepEqual(datos.rutinas[dia].map(({ titulo, hora }) => [titulo, hora]), lista.map(({ titulo, hora }) => [titulo, hora]), dia);
  }
}

for (const { version, texto } of ANTIGUAS) {
  test(`los datos de la versión ${version} pasan a la 7 sin perder nada, con una copia intacta`, async () => {
    const guardado = crearGuardado(texto);
    const datos = crearPersistenciaLocal(guardado).leer();
    assert.equal(datos.version, 7);
    assert.deepEqual([datos.cuentas, datos.saldos, datos.dinero], [[], {}, { tarjeta: false }]);
    comprobar(datos, texto);
    comprobar(JSON.parse(guardado.mapa.get("cauce:datos")), texto);

    const antes = JSON.parse(texto);
    const almacen = abrir(guardado);
    const dia = await almacen.cargarDia();
    // Lo que ya estaba marcado hoy sigue marcado, y no sale dos veces.
    assert.equal(dia.suplementos.length, antes.suplementos.reduce((suma, { tomas = [1] }) => suma + tomas.length, 0));
    assert.equal(dia.suplementos.filter(({ hora }) => hora).length, 1);
    // El tiempo de lectura ya registrado no cambia, aunque los libros se cuenten ahora por páginas.
    const minutosDeLibros = (datos) => Object.values(datos.actividades).flat().filter(({ modulo }) => modulo === "libros").reduce((suma, { minutos }) => suma + minutos, 0);
    if (version < 3) assert.ok(minutosDeLibros(antes) > 0);
    assert.equal(minutosDeLibros(JSON.parse(guardado.mapa.get("cauce:datos"))), minutosDeLibros(antes));
    assert.equal(guardado.mapa.get(`cauce:datos:v${version}`), texto, "la copia no cambia después");
  });

  test(`una copia de la versión ${version} se puede restaurar`, async () => {
    const almacen = crearAlmacen(crearPersistenciaMemoria(crearDatosVacios()), AHORA);
    await almacen.restaurar(texto);
    comprobar(JSON.parse(await almacen.exportar()), texto);
  });
}

/** Datos de la versión 2 con otros módulos y listas. */
const deLa2 = (modulos, cambios = {}) => {
  const datos = JSON.parse(leer(2));
  return JSON.stringify({ ...datos, preferencias: { ...datos.preferencias, modulos }, renovaciones: [], animo: {}, ...cambios });
};

test("al actualizar se encienden una vez los módulos nuevos, sin tocar los demás", async () => {
  const guardado = crearGuardado(deLa2(["plan", "agua"]));
  const almacen = abrir(guardado);
  const dia = await almacen.cargarDia();
  assert.deepEqual([[...dia.modulos], dia.novedades], [["plan", "agua", "renovaciones", "dias"], ["renovaciones", "dias"]]);

  await almacen.activarModulo("dias", false);
  assert.deepEqual((await almacen.cargarDia()).novedades, ["renovaciones"]);
  await almacen.aceptarNovedades();
  const despues = await abrir(guardado).cargarDia();
  assert.deepEqual([[...despues.modulos], despues.novedades], [["plan", "agua", "renovaciones"], []]);
  // Tampoco vuelve si luego se restaura aquí una copia antigua.
  await almacen.restaurar(deLa2(["plan", "agua"]));
  const restaurado = await almacen.cargarDia();
  assert.deepEqual([[...restaurado.modulos], restaurado.novedades], [["plan", "agua", "renovaciones"], []]);
});

test("si ya se habían usado y están apagados, se respeta", async () => {
  const { renovaciones, animo } = JSON.parse(leer(2));
  const dia = await abrir(crearGuardado(deLa2(["plan"], { renovaciones, animo }))).cargarDia();
  assert.deepEqual([[...dia.modulos], dia.novedades], [["plan"], []]);
  const activos = await abrir(crearGuardado(leer(2))).cargarDia();
  assert.deepEqual(activos.novedades, [], "con los módulos ya encendidos no hay aviso");
});

test("quien empieza de cero no recibe módulos encendidos ni avisos", async () => {
  const dia = await crearAlmacen(crearPersistenciaMemoria(crearDatosVacios()), AHORA).cargarDia();
  assert.deepEqual([[...dia.modulos], dia.novedades], [["plan"], []]);
});

test("los datos antiguos vacíos, o de antes de tener agua y citas, también sirven", async () => {
  const { maximoDiario } = crearDatosVacios().preferencias;
  const base = { version: 1, preferencias: { maximoDiario, modulos: ["plan"] }, tareas: [], objetivos: [], deporte: [], proyectos: [], libros: [], energia: {}, actividades: {} };
  const guardado = crearGuardado(JSON.stringify(base));
  const almacen = abrir(guardado);
  assert.equal((await almacen.cargarDia()).fecha, HOY);
  assert.ok(await almacen.guardar("frases", { texto: "Una frase inventada", autor: "" }));
});

test("con datos dañados o de una versión futura avisa y no toca nada", () => {
  const roto = (cambio) => JSON.stringify({ ...JSON.parse(leer(1)), ...cambio });
  const casos = ["{roto", "null", "[]", "{}", roto({ version: 8 }), roto({ preferencias: null }), roto({ preferencias: { modulos: "plan" } }), roto({ tareas: {} }), roto({ agua: [] })];
  for (const texto of casos) {
    const guardado = crearGuardado(texto);
    assert.throws(() => crearPersistenciaLocal(guardado).leer(), undefined, texto.slice(0, 30));
    assert.deepEqual([...guardado.mapa], [["cauce:datos", texto]]);
  }
});

test("si no se puede guardar la copia previa, los datos se quedan como estaban", () => {
  const guardado = crearGuardado(leer(2));
  guardado.setItem = () => {
    throw new Error("Sin espacio");
  };
  assert.throws(() => crearPersistenciaLocal(guardado).leer());
  assert.deepEqual([...guardado.mapa], [["cauce:datos", leer(2)]]);
});
