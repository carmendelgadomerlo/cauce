import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";
import { crearFotosMemoria } from "../js/datos/fotos.js";
import { LAMINAS, TEMAS_LAMINA } from "../js/modulos/laminas.js";
import { clavesDe, esDeLaApp, describirEscena, nombreTablero, PIEZAS_MAXIMAS } from "../js/plan/tablero.js";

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

test("una lámina se guarda por su identificador: no ocupa como imagen propia ni se puede inventar", async () => {
  const { almacen, fotos } = abrir();
  await almacen.guardarPieza("2026", { tipo: "foto", lamina: LAMINAS[0].id, texto: LAMINAS[0].nombre });
  const [pieza] = (await almacen.cargarTablero("anual")).piezas;
  assert.deepEqual([pieza.foto, pieza.texto, await almacen.contarFotos()], [LAMINAS[0].id, LAMINAS[0].nombre, 0]);
  for (const lamina of ["cuadro-99", "../otra", ""]) await assert.rejects(almacen.guardarPieza("2026", { tipo: "foto", lamina }));
  await assert.rejects(almacen.guardarPieza("2026", { tipo: "foto", lamina: LAMINAS[0].id }, crearImagen()));
  await almacen.borrarPieza("2026", pieza.id);
  assert.deepEqual(await fotos.listar(), []);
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

test("la descripción para la IA lleva solo lo escrito y siempre el mismo estilo", () => {
  assert.equal(describirEscena("  \n "), "");
  const [una, otra] = ["Una casa  con\nhuerto. ", "El mar"].map(describirEscena);
  assert.match(una, /^Ilustración en acuarela suave de esta escena: Una casa con huerto\. /);
  assert.equal(una.replace("Una casa con huerto", ""), otra.replace("El mar", ""));
  for (const parte of [/de espaldas o sin rasgos/, /Sin texto/, /ciruela, coral/]) assert.match(una, parte);
});
