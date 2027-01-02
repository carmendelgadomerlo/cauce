// El esquema de Supabase tiene sitio para todo lo que guarda la app. No se conecta a ninguna base de datos:
// los permisos se prueban con supabase/pruebas/rls.sql.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { crearDatosDemo } from "../js/datos/demo.js";
import { VERSION } from "../js/datos/migrar.js";
import { COLECCIONES } from "../js/modulos/colecciones.js";
import { SALDO_MAXIMO } from "../js/plan/dinero.js";
import { PIEZAS_MAXIMAS, SEMILLA_MAXIMA } from "../js/plan/tablero.js";

const CARPETA = new URL("../supabase/migrations/", import.meta.url);
const sql = readdirSync(CARPETA).sort().map((archivo) => readFileSync(new URL(archivo, CARPETA), "utf8")).join("\n").replace(/\r\n/g, "\n");
const tablas = new Map(
  [...sql.matchAll(/^create table public\.(\w+) \(\n([\s\S]*?)\n\);/gm)].map(([, nombre, cuerpo]) => [
    nombre,
    new Map([...cuerpo.matchAll(/^ {2}(\w+) (.*)$/gm)].map(([, columna, resto]) => [columna, resto])),
  ]),
);
// Las columnas que añaden o quitan las migraciones de después.
for (const [, tabla, cambios] of sql.matchAll(/^alter table public\.(\w+)([\s\S]*?);/gm)) {
  for (const [, columna] of cambios.matchAll(/drop column (\w+)/g)) tablas.get(tabla).delete(columna);
  for (const [, columna, resto] of cambios.matchAll(/add column (\w+) (.*)/g)) tablas.get(tabla).set(columna, resto);
}
const conGuion = (campo) => campo.replace(/[A-Z]/g, (letra) => `_${letra.toLowerCase()}`);

// Lo que se guarda además de los campos del formulario. Ver EXTRAS en js/datos/copia.js.
const EXTRAS = {
  tareas: ["hecha"],
  citas: ["hecha"],
  cuentas: ["cerrada"],
  objetivos: ["semanalDesde", "conseguido"],
  proyectos: ["objetivoId", "pasos"],
  suplementos: ["avisado"],
  libros: ["minutos", "foto"],
  guardados: ["visitado", "citaId"],
  renovaciones: ["dia", "diaFin", "hecha", "historial", "pospuesto", "suplementoId"],
};

test("cada lista tiene su tabla, con una columna por campo y todas sus opciones", () => {
  for (const [coleccion, { campos }] of Object.entries(COLECCIONES)) {
    const columnas = tablas.get(coleccion);
    assert.ok(columnas, coleccion);
    for (const campo of [...campos.map(({ id }) => id), ...(EXTRAS[coleccion] ?? [])]) assert.ok(columnas.has(conGuion(campo)), `${coleccion}.${campo}`);
    for (const { id, tipo, opciones, maximo } of campos) {
      const regla = columnas.get(conGuion(id));
      if (tipo === "opcion") {
        const enSql = [...regla.match(/ in \((.*?)\)/)[1].matchAll(/'(.*?)'/g)].map(([, valor]) => valor);
        assert.deepEqual(enSql.sort(), opciones.map((una) => una.id).sort(), `${coleccion}.${id}`);
      }
      if (tipo === "texto") assert.match(regla, new RegExp(`(<=|and) ${maximo}\\)`), `${coleccion}.${id}`);
    }
  }
});

test("la versión de los datos y los límites del tablero son los de la última migración", () => {
  assert.equal(Number([...sql.matchAll(/version_datos (?:smallint not null|set) default (\d+)/g)].at(-1)[1]), VERSION);
  const tableros = tablas.get("tableros");
  assert.ok(!tableros.has("plantilla"));
  assert.ok(tableros.get("semilla").includes(`between 0 and ${SEMILLA_MAXIMA}`));
  assert.ok(tableros.get("piezas").includes(`<= ${PIEZAS_MAXIMAS}`));
});

test("los importes caben, y un saldo es siempre de una cuenta propia", () => {
  for (const [tabla, columna] of [["cuentas", "aportado"], ["saldos", "saldo"], ["saldos", "movimiento"]]) {
    assert.match(tablas.get(tabla).get(columna), new RegExp(`^bigint .* and ${SALDO_MAXIMO}\\)`), columna);
  }
  assert.match(sql, /foreign key \(user_id, cuenta_id\) references public\.cuentas \(user_id, id\) on delete cascade/);
  assert.match(sql, /primary key \(user_id, cuenta_id, dia\)/);
});

test("los datos de la demo caben: no hay campos sin columna", () => {
  const datos = crearDatosDemo();
  for (const coleccion of Object.keys(COLECCIONES)) {
    for (const elemento of datos[coleccion]) for (const campo of Object.keys(elemento)) assert.ok(tablas.get(coleccion).has(conGuion(campo)), `${coleccion}.${campo}`);
  }
  for (const campo of Object.keys(datos.preferencias)) assert.ok(tablas.get("perfiles").has(conGuion(campo)), campo);
});

test("ninguna tabla se queda sin permisos ni fuera de la prueba con dos usuarios", () => {
  const conReglas = [...sql.matchAll(/foreach tabla in array array\[([\s\S]*?)\]/g)].flatMap(([, lista]) => [...lista.matchAll(/'(\w+)'/g)]).map(([, tabla]) => tabla);
  assert.deepEqual(conReglas.sort(), [...tablas.keys()].sort());
  const prueba = readFileSync(new URL("../supabase/pruebas/rls.sql", import.meta.url), "utf8");
  for (const [tabla, columnas] of tablas) {
    assert.ok(prueba.includes(`insert into public.${tabla} (`), tabla);
    assert.match(columnas.get(tabla === "perfiles" ? "id" : "user_id"), /references auth\.users \(id\) on delete cascade/, tabla);
  }
});
