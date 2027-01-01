// Arranca la app en el navegador de prueba y comprueba lo que se ve.
import assert from "node:assert/strict";
import { crearDatosVacios } from "../../js/datos/almacen.js";
import { crearDatosDemo } from "../../js/datos/demo.js";
import { MODULOS } from "../../js/modulos/catalogo.js";
import { aClave } from "../../js/plan/fechas.js";
import { abrirNavegador } from "./dom.js";
import { crearServidor } from "./servidor.js";

const CLAVE_DATOS = "cauce:datos";
const TEXTO_ROTO = /\[object|undefined|NaN|\bnull\b|\bfalse\b|Invalid/;
export const TODOS = MODULOS.filter(({ disponible }) => disponible).map(({ id }) => id);

/** El Supabase de mentira al que se conecta la app en las pruebas. */
export const servidor = crearServidor();

let navegador;
let rutas;

export const ponerDatos = (datos) => localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos));
export const conModulos = (datos, modulos) => ({ ...datos, preferencias: { ...datos.preferencias, modulos } });
export const pantalla = () => document.querySelector("#pantalla");
export const ventana = () => document.querySelector("dialog[open]");

/** Espera a que terminen los guardados y las recargas, que en las pruebas son inmediatos. */
export async function asentar() {
  for (let vuelta = 0; vuelta < 8; vuelta += 1) await new Promise((seguir) => setImmediate(seguir));
}

export async function abrir(ruta) {
  navegador.ir(`#/${ruta}`);
  await asentar();
}

/** Textos que lee una persona o un lector de pantalla. */
function textosDe(nodo) {
  const nombres = [...nodo.recorrer()].flatMap((uno) => ["aria-label", "title", "placeholder", "href", "src", "alt"].map((atributo) => uno.getAttribute(atributo) ?? ""));
  return [nodo.textContent, ...nombres];
}

export function comprobar(lugar) {
  for (const texto of textosDe(document.body)) {
    const roto = TEXTO_ROTO.exec(texto);
    assert.ok(!roto, `${lugar}: sale «${roto?.[0]}» en «${texto.slice(Math.max(0, roto?.index - 60), roto?.index + 60)}»`);
  }
  // Todo botón y todo enlace tiene nombre.
  for (const control of document.body.querySelectorAll("button, a")) {
    assert.ok(control.textContent.trim() || control.getAttribute("aria-label"), `${lugar}: hay un botón o un enlace sin nombre`);
  }
}

export function comprobarPantalla(ruta) {
  const titulo = document.querySelector("h1");
  // En la Entrada el título es el logo, con su texto alternativo.
  assert.ok(titulo?.textContent.trim() || titulo?.querySelector("img")?.getAttribute("alt"), `${ruta}: no tiene título`);
  const contenido = document.querySelector(".contenido") ?? pantalla();
  assert.ok(contenido.textContent.trim().length > 10, `${ruta}: está en blanco`);
  assert.doesNotMatch(pantalla().textContent, /No he podido|Cargando/, `${ruta}: no ha terminado de cargar`);
  comprobar(ruta);
}

/** Todas las direcciones de la app, con cada módulo y con los elementos que tienen página propia. */
export function direcciones(datos) {
  const propias = {
    modulo: [...TODOS, "no-existe"],
    calendario: ["mes", "semana", aClave(new Date())],
    vision: ["tablero", "montana", "no-existe", ...datos.objetivos.map(({ id }) => id)],
  };
  return Object.keys(rutas).flatMap((ruta) => [ruta, ...(propias[ruta] ?? []).map((id) => `${ruta}/${id}`)]);
}

/** Abre la app con datos propios. Nada de las pruebas sale a la red. */
export async function arrancar() {
  navegador = abrirNavegador();
  delete globalThis.BroadcastChannel; // Con él abierto, Node no termina.
  globalThis.supabase = await servidor.cargar();
  globalThis.fetch = async () => {
    throw new TypeError("En las pruebas no hay red.");
  };
  ponerDatos(conModulos(crearDatosVacios(), TODOS));
  ({ RUTAS: rutas } = await import("../../js/app.js"));
  await asentar();
}

// Celdas de un calendario: son todas iguales, así que basta con pulsar unas pocas.
const REPETIDOS = ["calendario__dia", "dia-celda"];
const REPETIDOS_QUE_SE_PULSAN = 3;

/** Pulsa, uno a uno y siempre con los mismos datos, todos los botones y casillas de una pantalla. */
export async function pulsarTodo(ruta) {
  const datos = conModulos(crearDatosDemo(), TODOS);
  const preparar = async () => {
    ponerDatos(datos);
    await abrir(ruta);
    const controles = pantalla().querySelectorAll('button, input[type="checkbox"], summary');
    const repetidos = controles.filter((control) => REPETIDOS.some((clase) => control.classList.contains(clase)));
    return controles.filter((control) => !repetidos.slice(REPETIDOS_QUE_SE_PULSAN).includes(control));
  };
  let controles = await preparar();
  assert.doesNotMatch(pantalla().textContent, /No he podido cargar/, ruta);
  for (let indice = 0; indice < controles.length; indice += 1) {
    if (indice) controles = await preparar();
    const control = controles[indice];
    const nombre = control.getAttribute("aria-label") || control.textContent || control.parentElement.textContent;
    control.click();
    await asentar();
    const lugar = `${ruta}, tras pulsar «${nombre.trim()}»`;
    comprobar(lugar);
    assert.equal(document.querySelector("#errores").textContent, "", lugar);
    if (!ventana()) assert.doesNotMatch(pantalla().textContent, /No he podido cargar/, lugar);
    // Cerrar la ventana sin guardar no deja otra abierta.
    ventana()?.close();
    await asentar();
    assert.equal(ventana(), null, `${lugar}: queda una ventana abierta`);
  }
}
