import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearDatosDemo, crearPersistenciaMemoria } from "../js/datos/demo.js";
import { crearPersistenciaLocal } from "../js/datos/local.js";

const AHORA = () => new Date(2027, 0, 6, 10);

/** Datos con la forma de la versión 1: sin nada de lo que llegó con la 2. */
function crearAntiguos(datos) {
  const { renovaciones, frases, frase, animo, montana, ...resto } = structuredClone(datos);
  const { maximoDiario, modulos } = resto.preferencias;
  return {
    ...resto,
    version: 1,
    preferencias: { maximoDiario, modulos: modulos.filter((id) => !["renovaciones", "dias"].includes(id)) },
    libros: resto.libros.map(({ autor, paginasTotales, paginaActual, ...libro }) => libro),
  };
}

function crearGuardado(texto) {
  const mapa = new Map([["cauce:datos", texto]]);
  return { mapa, getItem: (clave) => mapa.get(clave) ?? null, setItem: (clave, valor) => mapa.set(clave, valor) };
}

/** Todo lo que había antes tiene que seguir igual, aunque haya campos de más. */
function contiene(actual, antiguo, ruta = "") {
  if (antiguo === null || typeof antiguo !== "object") return assert.equal(actual, antiguo, ruta);
  if (Array.isArray(antiguo)) assert.equal(actual.length, antiguo.length, ruta);
  for (const clave of Object.keys(antiguo)) contiene(actual[clave], antiguo[clave], `${ruta}.${clave}`);
}

test("los datos antiguos completos pasan al formato nuevo sin perder nada, con una copia intacta", async () => {
  const { version, ...antiguos } = crearAntiguos(crearDatosDemo(AHORA()));
  const texto = JSON.stringify({ version, ...antiguos });
  const guardado = crearGuardado(texto);
  const leidos = crearPersistenciaLocal(guardado).leer();
  assert.equal(leidos.version, 2);
  contiene(leidos, antiguos);
  assert.equal(guardado.mapa.get("cauce:datos:v1"), texto);
  contiene(JSON.parse(guardado.mapa.get("cauce:datos")), antiguos);

  const almacen = crearAlmacen(crearPersistenciaLocal(guardado), AHORA);
  assert.ok((await almacen.cargarDia()).citas.length);
  assert.equal((await almacen.listar("libros"))[0].titulo, "El faro de papel");
  assert.equal(guardado.mapa.get("cauce:datos:v1"), texto, "la copia no cambia después");
});

test("los datos antiguos vacíos, o de antes de tener agua y citas, también sirven", async () => {
  const vacios = crearAntiguos(crearDatosVacios());
  const { agua, citas, suplementos, skincare, rutinas, aligerado, recolocacion, ...muyAntiguos } = vacios;
  for (const datos of [vacios, muyAntiguos]) {
    const guardado = crearGuardado(JSON.stringify(datos));
    const almacen = crearAlmacen(crearPersistenciaLocal(guardado), AHORA);
    assert.deepEqual([...(await almacen.cargarDia()).modulos], ["plan"]);
    assert.equal(await almacen.guardar("frases", { texto: "Una frase inventada", autor: "" }).then(Boolean), true);
  }
});

test("una copia antigua se puede restaurar", async () => {
  const antiguos = crearAntiguos(crearDatosDemo(AHORA()));
  const almacen = crearAlmacen(crearPersistenciaMemoria(crearDatosVacios()), AHORA);
  await almacen.restaurar(JSON.stringify(antiguos));
  const { recolocacion, aligerado, version, ...esperado } = antiguos;
  contiene(JSON.parse(await almacen.exportar()), esperado);
});

test("con datos dañados o de una versión futura avisa y no toca nada", () => {
  const roto = (cambio) => JSON.stringify({ ...crearAntiguos(crearDatosVacios()), ...cambio });
  const casos = ["{roto", "null", "[]", "{}", roto({ version: 3 }), roto({ preferencias: null }), roto({ tareas: {} }), roto({ agua: [] })];
  for (const texto of casos) {
    const guardado = crearGuardado(texto);
    assert.throws(() => crearPersistenciaLocal(guardado).leer(), undefined, texto.slice(0, 30));
    assert.deepEqual([...guardado.mapa], [["cauce:datos", texto]]);
  }
});

test("si no se puede guardar la copia previa, los datos se quedan como estaban", () => {
  const texto = JSON.stringify(crearAntiguos(crearDatosDemo(AHORA())));
  const guardado = crearGuardado(texto);
  guardado.setItem = () => {
    throw new Error("Sin espacio");
  };
  assert.throws(() => crearPersistenciaLocal(guardado).leer());
  assert.deepEqual([...guardado.mapa], [["cauce:datos", texto]]);
});
