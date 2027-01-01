import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";
import { crearFotosMemoria } from "../js/datos/fotos.js";
import { LAMINAS, TEMAS_LAMINA } from "../js/modulos/laminas.js";
import { DIBUJOS, dibujosPara } from "../js/modulos/metas.js";
import { clavesDe, claveSiguiente, esDeLaApp, nombreTablero, PIEZAS_MAXIMAS, TEXTO_MAXIMO } from "../js/plan/tablero.js";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const crearImagen = (contenido = PNG, type = "image/png") => new Blob([contenido], { type });

function abrir(fotos = crearFotosMemoria()) {
  const datos = { ...crearDatosVacios(), objetivos: [{ id: "o1", titulo: "Objetivo", periodo: "anual", prioridad: "media", fechaLimite: "2027-12-31", minutos: 0, minutosSemana: 0 }] };
  const reloj = { ahora: new Date(2026, 10, 6, 10) };
  return { almacen: crearAlmacen(crearPersistenciaMemoria(datos), () => reloj.ahora, fotos), fotos, reloj };
}

test("cada día tiene su año y su semestre", () => {
  assert.deepEqual(clavesDe("2026-06-30"), { anual: "2026", semestral: "2026-1" });
  assert.deepEqual(clavesDe("2026-07-01"), { anual: "2026", semestral: "2026-2" });
  assert.equal(nombreTablero("2026-2"), "Segundo semestre de 2026");
  assert.deepEqual(["anual", "semestral"].map((periodo) => claveSiguiente(periodo, "2026-12-01")), ["2027", "2027-1"]);
  assert.equal(claveSiguiente("anual", "2026-11-30"), null);
});

test("añadir, ordenar, cambiar y quitar piezas; al quitar una foto también se borra el archivo", async () => {
  const { almacen, fotos } = abrir();
  await almacen.guardarPieza("2026", { tipo: "texto", texto: "Calma" });
  await almacen.guardarPieza("2026", { tipo: "foto", texto: "Mar", objetivoId: "o1" }, crearImagen());
  let { piezas } = await almacen.cargarTablero("anual");
  assert.deepEqual(piezas.map(({ texto, objetivoId }) => [texto, objetivoId]), [["Calma", null], ["Mar", "o1"]]);
  await almacen.moverPieza("2026", piezas[1].id, -1);
  await almacen.guardarPieza("2026", { ...piezas[1], texto: "Playa" }, crearImagen());
  ({ piezas } = await almacen.cargarTablero("anual"));
  assert.deepEqual(piezas.map(({ texto }) => texto), ["Playa", "Calma"]);
  assert.equal((await fotos.listar()).length, 1); // La foto cambiada no se queda suelta.
  await almacen.borrarPieza("2026", piezas[0].id);
  assert.deepEqual(await fotos.listar(), []);
});

test("solo acepta JPG, PNG y WebP de verdad, y hasta el máximo de piezas", async () => {
  const { almacen, fotos } = abrir();
  const svg = crearImagen('<svg xmlns="http://www.w3.org/2000/svg"/>');
  await assert.rejects(almacen.guardarPieza("2026", { tipo: "foto" }, svg));
  assert.deepEqual(await fotos.listar(), []);
  for (let numero = 0; numero < PIEZAS_MAXIMAS; numero += 1) await almacen.guardarPieza("2026", { tipo: "texto", texto: `Pieza ${numero}` });
  await assert.rejects(almacen.guardarPieza("2026", { tipo: "foto" }, crearImagen()), /como mucho/);
  assert.deepEqual(await fotos.listar(), []);
});

test("al cambiar de año empieza uno nuevo y el anterior se puede mirar", async () => {
  const { almacen, reloj } = abrir();
  await almacen.guardarPieza("2026", { tipo: "texto", texto: "Calma" });
  reloj.ahora = new Date(2027, 0, 2, 10);
  const actual = await almacen.cargarTablero("anual");
  assert.deepEqual([actual.clave, actual.piezas.length, actual.anteriores], ["2027", 0, ["2026"]]);
  const anterior = await almacen.cargarTablero("anual", "2026");
  assert.deepEqual([anterior.esActual, anterior.piezas.length], [false, 1]);
});

test("al borrar un objetivo, su pieza se queda sin enlace", async () => {
  const { almacen } = abrir();
  await almacen.guardarPieza("2026", { tipo: "texto", texto: "Calma", objetivoId: "o1" });
  await almacen.borrar("objetivos", "o1");
  assert.equal((await almacen.cargarTablero("anual")).piezas[0].objetivoId, null);
});

test("la copia con fotos las recupera en otro navegador; sin ellas, se conserva el resto", async () => {
  const { almacen } = abrir();
  await almacen.guardarPieza("2026", { tipo: "foto", texto: "Mar" }, crearImagen());
  const otro = abrir();
  assert.equal(await otro.almacen.restaurar(await almacen.exportar({ conFotos: true })), 0);
  const [pieza] = (await otro.almacen.cargarTablero("anual")).piezas;
  assert.deepEqual(new Uint8Array(await (await otro.almacen.leerFoto(pieza.foto)).arrayBuffer()), PNG);

  const sin = abrir();
  await sin.almacen.restaurar(await almacen.exportar());
  assert.equal((await sin.almacen.cargarTablero("anual")).piezas[0].texto, "Mar");
  assert.equal(await sin.almacen.leerFoto(pieza.foto), null);
});

test("una meta guarda su dibujo y una frase su fondo, sin ocupar como imagen propia ni poder inventarlos", async () => {
  const { almacen, fotos } = abrir();
  await almacen.guardarPieza("2026", { tipo: "foto", imagen: "meta-casa", texto: "Una casa", objetivoId: "o1" });
  await almacen.guardarPieza("2026", { tipo: "texto", imagen: LAMINAS[0].id, texto: "Con calma" });
  const leer = async () => (await almacen.cargarTablero("anual")).piezas;
  const [meta, frase] = await leer();
  assert.deepEqual([meta.foto, frase.foto, await almacen.contarFotos()], ["meta-casa", LAMINAS[0].id, 0]);
  await assert.rejects(almacen.guardarPieza("2026", { tipo: "foto", imagen: "meta-casa", texto: " " }));
  for (const imagen of ["meta-otra", "../otra", "", LAMINAS[0].id]) await assert.rejects(almacen.guardarPieza("2026", { tipo: "foto", imagen, texto: "x" }), undefined, imagen);
  await assert.rejects(almacen.guardarPieza("2026", { tipo: "texto", imagen: "meta-casa", texto: "x" }));
  await assert.rejects(almacen.guardarPieza("2026", { tipo: "foto", imagen: "meta-casa", texto: "x" }, crearImagen()));

  // Cambiar el dibujo, dejar el fondo como estaba y quitarlo.
  await almacen.guardarPieza("2026", { id: meta.id, tipo: "foto", imagen: "meta-viaje", texto: "Viajar" });
  await almacen.guardarPieza("2026", { id: frase.id, tipo: "texto", texto: "Sin prisa" });
  assert.deepEqual((await leer()).map(({ texto, foto }) => [texto, foto]), [["Viajar", "meta-viaje"], ["Sin prisa", LAMINAS[0].id]]);
  await almacen.guardarPieza("2026", { id: frase.id, tipo: "texto", imagen: null, texto: "Sin prisa" });
  assert.equal((await leer())[1].foto, null);
  assert.deepEqual(await fotos.listar(), []);
});

test("una lámina suelta de antes se ve, se cambia y se quita", async () => {
  const pieza = { id: "l1", tipo: "foto", texto: "Un árbol", foto: "lamina-casa-1", objetivoId: null };
  const almacen = crearAlmacen(crearPersistenciaMemoria({ ...crearDatosVacios(), tablero: { 2026: { plantilla: "cuadricula", piezas: [pieza] } } }), () => new Date(2026, 10, 6));
  await almacen.guardarPieza("2026", { id: "l1", tipo: "foto", texto: "Mi árbol" });
  const [cambiada] = (await almacen.cargarTablero("anual")).piezas;
  assert.deepEqual([cambiada.texto, cambiada.foto], ["Mi árbol", "lamina-casa-1"]);
  await almacen.borrarPieza("2026", "l1");
  assert.equal((await almacen.cargarTablero("anual")).piezas.length, 0);
});

test("convertir una meta en objetivo la enlaza una sola vez, y al conseguirlo lo dice sin guardarlo", async () => {
  const { almacen } = abrir();
  const titulo = "x".repeat(TEXTO_MAXIMO);
  await almacen.guardarPieza("2026", { tipo: "foto", imagen: "meta-casa", texto: titulo });
  const [{ id }] = (await almacen.cargarTablero("anual")).piezas;
  const datos = { titulo, periodo: "anual", prioridad: "media", fechaLimite: "2026-12-31", minutos: 0, minutosSemana: 0 };
  const objetivoId = await almacen.convertirPieza("2026", id, datos);
  await assert.rejects(almacen.convertirPieza("2026", id, datos));
  await almacen.marcarObjetivo(objetivoId, true);
  const [pieza] = (await almacen.cargarTablero("anual")).piezas;
  assert.deepEqual([pieza.objetivoId, pieza.conseguida], [objetivoId, true]);
  assert.ok(!(await almacen.exportar()).includes("conseguida"));
});

test("en diciembre se puede empezar el tablero que viene, y los anteriores solo se miran", async () => {
  const { almacen, reloj } = abrir();
  assert.equal((await almacen.cargarTablero("anual")).siguiente, null);
  reloj.ahora = new Date(2026, 11, 3, 10);
  const { siguiente } = await almacen.cargarTablero("anual");
  await almacen.guardarPieza(siguiente, { tipo: "foto", imagen: "meta-casa", texto: "Una casa" });
  const que = async (clave) => (({ esActual, editable, piezas }) => [esActual, editable, piezas.length])(await almacen.cargarTablero("anual", clave));
  assert.deepEqual([await que(siguiente), await que("2025")], [[false, true, 1], [false, false, 0]]);
  reloj.ahora = new Date(2027, 0, 1, 10);
  assert.deepEqual(await que(null), [true, true, 1]);
});

test("están los 22 dibujos, y cada uno tiene su archivo", () => {
  const archivos = readdirSync(new URL("../assets/metas/", import.meta.url)).filter((uno) => uno.endsWith(".svg"));
  assert.deepEqual(DIBUJOS.map(({ ruta }) => ruta.split("/").at(-1)).sort(), archivos.sort());
  assert.equal(archivos.length, 22);
  for (const { id } of DIBUJOS) assert.ok(esDeLaApp(id), id);
});

test("los dibujos que encajan con lo escrito salen primero, con la figura elegida", () => {
  const primeros = (texto) => dibujosPara({ texto, figura: "mujer" }).filter(({ encaja }) => encaja).map(({ id }) => id);
  const casos = { "Comprar un PISO": "meta-casa", "la hipoteca": "meta-casa", "Aprender inglés": "meta-idiomas", "Leer más libros": "meta-leer-mujer", "adoptar una perra": "meta-mascota" };
  for (const [texto, id] of Object.entries(casos)) assert.deepEqual(primeros(texto), [id], texto);
  assert.deepEqual(primeros("Marte"), [], "«mar» no está en «Marte»");
  assert.equal(dibujosPara({ texto: "mi casa" })[0].id, "meta-casa");
  // Con figura, una por meta. Sin ella, las dos, con nombres distintos.
  assert.deepEqual(["mujer", "hombre", "ninguna", null].map((figura) => dibujosPara({ figura }).length), [18, 18, 22, 22]);
  assert.equal(new Set(dibujosPara().map(({ nombre }) => nombre)).size, 22);
  // El que ya tiene la pieza sale siempre.
  assert.ok(dibujosPara({ figura: "mujer", actual: "meta-leer-hombre" }).some(({ id }) => id === "meta-leer-hombre"));
});

test("cada lámina tiene un tema de la lista, su archivo y sus créditos, y hay dos o más por tema", () => {
  const creditos = readFileSync(new URL("../assets/laminas/CREDITOS.md", import.meta.url), "utf8");
  for (const tema of TEMAS_LAMINA) assert.ok(LAMINAS.filter((una) => una.tema === tema).length >= 2, tema);
  assert.equal(new Set(LAMINAS.map(({ id }) => id)).size, LAMINAS.length);
  for (const { id, tema, nombre, ruta, credito } of LAMINAS) {
    assert.ok(esDeLaApp(id), id);
    if (credito) assert.ok(creditos.includes(`[${credito.titulo}](${credito.enlace})`), id);
    assert.ok(TEMAS_LAMINA.includes(tema) && nombre, id);
    assert.ok(existsSync(new URL(`../${ruta}`, import.meta.url)), id);
  }
});
