import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";
import { crearFotosMemoria } from "../js/datos/fotos.js";
import { buscarLamina, LAMINAS, TEMAS_LAMINA } from "../js/modulos/laminas.js";
import { COMPOSICIONES, crearPaginas, sitioLibre } from "../js/plan/collage.js";
import { clavesDe, claveSiguiente, deseosMaximos, esDeLaApp, nombreTablero, PIEZAS_MAXIMAS, repartirDeseos, separarDeseos, TEXTO_MAXIMO } from "../js/plan/tablero.js";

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

test("de lo escrito sale el collage entero: cada deseo con su dibujo o, si no hay, su texto", async () => {
  const { almacen } = abrir();
  await almacen.crearCollage("2026", ["gym", "familia", "comer saludable", "viajar", "que me toque la lotería", "Objetivo"]);
  const { semilla, piezas } = await almacen.cargarTablero("anual");
  assert.deepEqual(piezas.map(({ tipo, texto, etiqueta, foto, objetivoId }) => [tipo, texto, etiqueta, foto, objetivoId]), [
    ["foto", "gym", "gym", "meta-gym", null],
    ["foto", "familia", "familia", "meta-familia", null],
    ["foto", "comer saludable", "comer bien", "meta-comer", null],
    ["foto", "viajar", "viajar", "meta-viaje", null],
    ["texto", "que me toque la lotería", "", null, null],
    ["texto", "Objetivo", "", null, "o1"],
  ]);
  assert.equal(semilla, 0);
  await almacen.recomponer("2026", 4);
  assert.equal((await almacen.cargarTablero("anual")).semilla, 4);
  for (const mala of [-1, 1.5, "2", 1000000]) await assert.rejects(almacen.recomponer("2026", mala));
});

test("el dibujo lo consigue un dibujante aparte: si falla o no tiene, el deseo sale escrito", async () => {
  const pedidos = [];
  const dibujar = async ({ texto, usados }) => {
    pedidos.push([texto, [...usados]]);
    if (texto === "falla") throw new Error("sin conexión");
    return texto === "nada" ? null : { foto: "meta-casa", etiqueta: "otra" };
  };
  const almacen = crearAlmacen(crearPersistenciaMemoria(crearDatosVacios()), () => new Date(2026, 10, 6), crearFotosMemoria(), dibujar);
  await almacen.crearCollage("2026", ["uno", "falla", "nada"]);
  const { piezas } = await almacen.cargarTablero("anual");
  assert.deepEqual(piezas.map(({ tipo, texto, etiqueta, foto }) => [tipo, texto, etiqueta, foto]), [["foto", "uno", "otra", "meta-casa"], ["texto", "falla", "", null], ["texto", "nada", "", null]]);
  assert.deepEqual(pedidos, [["uno", []], ["falla", ["meta-casa"]], ["nada", ["meta-casa"]]]);
  await almacen.crearCollage("2026", ["uno", "falla"]);
  assert.equal(pedidos.length, 3, "a lo que ya estaba no se le busca otro dibujo");
});

test("al cambiar la lista, lo que sigue escrito conserva su dibujo, su etiqueta y su objetivo", async () => {
  const { almacen, fotos } = abrir();
  const leer = async () => (await almacen.cargarTablero("anual")).piezas;
  await almacen.crearCollage("2026", ["viajar", "leer"]);
  const [viajar, leerMas] = await leer();
  await almacen.guardarPieza("2026", { id: viajar.id, texto: "viajar", etiqueta: "Japón", objetivoId: "o1" }, crearImagen());
  await almacen.guardarPieza("2026", { id: leerMas.id, texto: "", etiqueta: "" }, crearImagen());
  await almacen.crearCollage("2026", ["ahorrar", "viajar"]);
  const piezas = await leer();
  assert.deepEqual(piezas.map(({ id, texto, etiqueta, objetivoId }) => [id === viajar.id || id === leerMas.id, texto, etiqueta, objetivoId]), [
    [false, "ahorrar", "ahorrar", null],
    [true, "viajar", "Japón", "o1"],
    [true, "", "", null], // una imagen sin palabras no está en la lista escrita, así que se queda
  ]);
  assert.equal((await fotos.listar()).length, 2);
  await almacen.crearCollage("2026", ["ahorrar"]);
  assert.equal((await fotos.listar()).length, 1, "la imagen del deseo quitado se borra");
  await almacen.borrarPieza("2026", leerMas.id);
  assert.deepEqual(await fotos.listar(), []);
});

test("caben seis deseos, o los que ya tenga un tablero de antes, y nada se guarda a medias", async () => {
  const { almacen } = abrir();
  const siete = Array.from({ length: 7 }, (_, numero) => `Deseo ${numero}`);
  await assert.rejects(almacen.crearCollage("2026", siete), /demasiados/);
  await assert.rejects(almacen.crearCollage("2026", []));
  await assert.rejects(almacen.crearCollage("2026", ["x".repeat(TEXTO_MAXIMO + 1)]));
  assert.equal((await almacen.cargarTablero("anual")).piezas.length, 0);
  assert.equal(deseosMaximos(siete.map((texto) => ({ texto }))), 7);
  assert.deepEqual(separarDeseos("  uno \n\n dos\r\n"), ["uno", "dos"]);
  const dos = [{ id: "a", texto: "x" }, { id: "b", texto: "x" }];
  assert.deepEqual(repartirDeseos(dos, ["x", "y"]), { orden: [dos[0], "y"], quitadas: [dos[1]] });
});

test("con la misma semilla sale siempre igual, hay seis composiciones y no falta ninguna pieza", () => {
  const piezas = Array.from({ length: PIEZAS_MAXIMAS }, (_, numero) => ({ id: String(numero) }));
  for (let semilla = 0; semilla < 40; semilla += 1) {
    const paginas = crearPaginas({ semilla, piezas });
    assert.deepEqual(paginas, crearPaginas({ semilla, piezas }));
    assert.equal(paginas.length, 2);
    assert.notDeepEqual(paginas[0].trozos.map(({ x }) => x), paginas[1].trozos.map(({ x }) => x));
    assert.deepEqual(paginas.flatMap(({ trozos }) => trozos.map(({ pieza }) => Number(pieza.id))).sort((a, b) => a - b), piezas.map((_, numero) => numero));
    for (const { fondo, trozos } of paginas) for (const id of [fondo, ...trozos.map(({ relleno }) => relleno.id)]) assert.ok(buscarLamina(id), id);
  }
  // Quitar o cambiar una pieza no mueve las demás.
  const forma = (cuantas) => crearPaginas({ semilla: 3, piezas: piezas.slice(0, cuantas) })[0].trozos.map(({ pieza, ...trozo }) => trozo);
  assert.deepEqual(forma(1), forma(6));
  assert.equal(new Set(COMPOSICIONES.map(String)).size, 6);
  for (const huecos of COMPOSICIONES) for (const [sitio, hueco] of huecos.entries()) {
    const [x, y, ancho, alto] = hueco;
    assert.ok(x >= 0 && y >= 0 && x + ancho <= 100 && y + alto <= 100, String(hueco));
    const [, , libreAncho, libreAlto] = sitioLibre(hueco, huecos.slice(sitio + 1));
    assert.ok(libreAncho >= 18 && libreAlto >= 18, `${hueco}: el texto no cabe`);
  }
});

test("solo acepta JPG, PNG y WebP de verdad", async () => {
  const { almacen, fotos } = abrir();
  await almacen.crearCollage("2026", ["viajar"]);
  const [{ id }] = (await almacen.cargarTablero("anual")).piezas;
  await assert.rejects(almacen.guardarPieza("2026", { id, texto: "viajar" }, crearImagen('<svg xmlns="http://www.w3.org/2000/svg"/>')));
  assert.deepEqual(await fotos.listar(), []);
  assert.equal((await almacen.cargarTablero("anual")).piezas[0].foto, "meta-viaje");
});

test("al cambiar de año empieza uno nuevo y el anterior se puede mirar", async () => {
  const { almacen, reloj } = abrir();
  await almacen.crearCollage("2026", ["Calma"]);
  reloj.ahora = new Date(2027, 0, 2, 10);
  const actual = await almacen.cargarTablero("anual");
  assert.deepEqual([actual.clave, actual.piezas.length, actual.anteriores], ["2027", 0, ["2026"]]);
  const anterior = await almacen.cargarTablero("anual", "2026");
  assert.deepEqual([anterior.esActual, anterior.piezas.length], [false, 1]);
});

test("al borrar un objetivo, su pieza se queda sin enlace", async () => {
  const { almacen } = abrir();
  await almacen.crearCollage("2026", ["Objetivo"]);
  await almacen.borrar("objetivos", "o1");
  const [{ texto, objetivoId }] = (await almacen.cargarTablero("anual")).piezas;
  assert.deepEqual([texto, objetivoId], ["Objetivo", null]);
});

test("la copia con fotos las recupera en otro navegador; sin ellas, se conserva el resto", async () => {
  const { almacen } = abrir();
  await almacen.crearCollage("2026", ["Mar"]);
  const [{ id }] = (await almacen.cargarTablero("anual")).piezas;
  await almacen.guardarPieza("2026", { id, texto: "Mar" }, crearImagen());
  const otro = abrir();
  assert.equal(await otro.almacen.restaurar(await almacen.exportar({ conFotos: true })), 0);
  const [pieza] = (await otro.almacen.cargarTablero("anual")).piezas;
  assert.deepEqual(new Uint8Array(await (await otro.almacen.leerFoto(pieza.foto)).arrayBuffer()), PNG);

  const sin = abrir();
  await sin.almacen.restaurar(await almacen.exportar());
  assert.equal((await sin.almacen.cargarTablero("anual")).piezas[0].texto, "Mar");
  assert.equal(await sin.almacen.leerFoto(pieza.foto), null);
});

test("un trozo cambia de dibujo, de pintura, de etiqueta o a una imagen propia, sin poder inventarlos", async () => {
  const { almacen, fotos } = abrir();
  await almacen.crearCollage("2026", ["una casa"]);
  const leer = async () => (await almacen.cargarTablero("anual")).piezas[0];
  const { id } = await leer();
  const cambiar = (cambio, archivo) => almacen.guardarPieza("2026", { id, texto: "una casa", etiqueta: "casa", ...cambio }, archivo);
  const como = async () => (({ tipo, foto, etiqueta }) => [tipo, foto, etiqueta])(await leer());
  await cambiar({ imagen: "meta-viaje", etiqueta: "lejos" });
  assert.deepEqual(await como(), ["foto", "meta-viaje", "lejos"]);
  await cambiar({ imagen: LAMINAS[0].id });
  assert.deepEqual(await como(), ["texto", LAMINAS[0].id, "casa"]);
  await cambiar({});
  assert.deepEqual(await como(), ["texto", LAMINAS[0].id, "casa"], "sin decir imagen, se queda la que hay");
  await cambiar({ imagen: null });
  assert.deepEqual(await como(), ["texto", null, "casa"]);
  await cambiar({}, crearImagen());
  assert.deepEqual([(await leer()).tipo, (await fotos.listar()).length], ["foto", 1]);
  for (const malo of [{ imagen: "meta-otra" }, { imagen: "../otra" }, { texto: " ", imagen: null }, { texto: " ", imagen: "meta-casa" }, { etiqueta: "x".repeat(25) }, { id: "otro" }]) {
    await assert.rejects(cambiar(malo), undefined, JSON.stringify(malo));
  }
  await cambiar({ imagen: "meta-casa" });
  assert.deepEqual(await fotos.listar(), [], "la imagen propia que se cambia no se queda suelta");
});

test("una lámina suelta de antes se ve, se cambia y se quita", async () => {
  const pieza = { id: "l1", tipo: "foto", texto: "Un árbol", etiqueta: "Un árbol", foto: "lamina-casa-1", objetivoId: null };
  const almacen = crearAlmacen(crearPersistenciaMemoria({ ...crearDatosVacios(), tablero: { 2026: { semilla: 0, piezas: [pieza] } } }), () => new Date(2026, 10, 6));
  await almacen.guardarPieza("2026", { id: "l1", texto: "Mi árbol" });
  const [cambiada] = (await almacen.cargarTablero("anual")).piezas;
  assert.deepEqual([cambiada.tipo, cambiada.texto, cambiada.foto], ["foto", "Mi árbol", "lamina-casa-1"]);
  await almacen.borrarPieza("2026", "l1");
  assert.equal((await almacen.cargarTablero("anual")).piezas.length, 0);
});

test("convertir una meta en objetivo la enlaza una sola vez, y al conseguirlo lo dice sin guardarlo", async () => {
  const { almacen } = abrir();
  const titulo = "x".repeat(TEXTO_MAXIMO);
  await almacen.crearCollage("2026", [titulo]);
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
  await almacen.crearCollage(siguiente, ["una casa"]);
  const que = async (clave) => (({ esActual, editable, piezas }) => [esActual, editable, piezas.length])(await almacen.cargarTablero("anual", clave));
  assert.deepEqual([await que(siguiente), await que("2025")], [[false, true, 1], [false, false, 0]]);
  reloj.ahora = new Date(2027, 0, 1, 10);
  assert.deepEqual(await que(null), [true, true, 1]);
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
