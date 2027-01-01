// Piezas que comparten las pantallas.
import { crear } from "../dom.js";
import { formatearDuracion } from "../plan/duracion.js";
import { deClave } from "../plan/fechas.js";
import { crearCuadroCabecera } from "./cuadros.js";

const formatoFecha = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric" });

/** «2026-12-30» → «30 de diciembre de 2026». */
export const formatearFecha = (clave) => formatoFecha.format(deClave(clave));

/**
 * Monta una pantalla: cabecera, carga, error con «Reintentar» y contenido.
 * - `lineas`: elementos que van bajo el título.
 * - `pedir`: función que devuelve los datos.
 * - `pintar`: recibe los datos y `{ titulo, recargar }`, y devuelve los elementos que se muestran.
 * - `cabecera`: función que la crea, si no es la de siempre.
 */
export async function montarPantalla(
  contenedor,
  { titulo, lineas = [], clase = "", cargando, error, pedir, pintar, cabecera = crearCabecera },
) {
  // tabindex="-1" permite mover el foco al título desde el código.
  const h1 = crear("h1", { tabindex: "-1" }, titulo);
  const contenido = crear("div", { class: `contenido ${clase}` });
  contenedor.replaceChildren(cabecera(h1, lineas), contenido);

  /** Vuelve a pedir los datos. `foco`: valores de data-foco, por preferencia, de los botones
   *  que pueden conservar el foco. */
  async function recargar(foco = []) {
    if (!contenido.isConnected) {
      // Se ha cambiado de pantalla, por ejemplo antes de pulsar «Deshacer»: se pone al día la actual.
      window.dispatchEvent(new Event("cauce:datos"));
      return;
    }
    let partes;
    try {
      partes = pintar(await pedir(), { titulo: h1, recargar });
    } catch {
      partes = [crearError(error, cargar)];
    }
    const teniaFoco = contenido.contains(document.activeElement);
    contenido.replaceChildren(...partes);
    const botones = [...contenido.querySelectorAll("[data-foco]")].filter((boton) => !boton.disabled);
    const boton = foco.map((valor) => botones.find((uno) => uno.dataset.foco === valor)).find(Boolean);
    if (boton) boton.focus({ preventScroll: true });
    // Si lo que tenía el foco ha desaparecido, pasa al título para no perderse.
    else if (foco.length || teniaFoco) h1.focus({ preventScroll: true });
  }

  function cargar() {
    const teniaFoco = contenido.contains(document.activeElement);
    contenido.replaceChildren(crearCargando(cargando));
    if (teniaFoco) h1.focus();
    return recargar();
  }

  // Ha llegado algo de la nube: se pinta sin pasar por «Cargando», para que no salte la página.
  window.addEventListener("cauce:sincronizado", function alLlegar() {
    if (contenido.isConnected) recargar([document.activeElement?.dataset?.foco].filter(Boolean));
    else window.removeEventListener("cauce:sincronizado", alLlegar);
  });
  await cargar();
}

/** El cuadro del mes a todo lo ancho, con el título encima. El velo asegura que se lea. */
export function crearCabecera(h1, lineas, clase = "") {
  return crear(
    "header",
    { class: `cabecera ${clase}` },
    crearCuadroCabecera(),
    crear("div", { class: "cabecera__texto" }, h1, ...lineas),
  );
}

/** Cabecera sin cuadro, para las pantallas que ya llevan uno dentro. */
export const crearCabeceraSimple = (h1, lineas) =>
  crear("header", { class: "cabecera-simple" }, h1, ...lineas);

/** Título de una sección con un enlace a su apartado. */
export function crearTituloSeccion(id, titulo, enlace) {
  return crear(
    "div",
    { class: "titulo-seccion" },
    crear("h2", { id }, titulo),
    enlace ? crear("a", { class: "enlace-suelto", href: enlace.href }, enlace.texto) : "",
  );
}

function crearCargando(texto) {
  return crear("div", { class: "tarjeta ancho-completo", role: "status" }, crear("p", {}, texto));
}

function crearError(texto, alReintentar) {
  const boton = crear("button", { class: "boton", type: "button" }, "Reintentar");
  boton.addEventListener("click", alReintentar);
  return crear(
    "div",
    { class: "tarjeta ancho-completo", role: "alert" },
    crear("h2", {}, texto),
    crear("p", {}, "Vuelve a intentarlo en un momento."),
    boton,
  );
}

/** Línea con el enlace a la pantalla anterior. */
export function crearVolver(href, nombre) {
  return crear("p", {}, crear("a", { class: "enlace-suelto", href }, `← Volver a ${nombre}`));
}

/** Tarjeta para cuando todavía no hay nada que mostrar. */
export function crearVacio(titulo, texto) {
  return crear("section", { class: "tarjeta vacio" }, crear("h2", {}, titulo), crear("p", {}, texto));
}

/** Aviso de que un módulo está apagado. Sus datos se pueden seguir viendo. */
export function crearApagado() {
  const aviso = crearVacio("Este módulo está apagado", "Sus datos siguen guardados. Actívalo en Mis módulos para verlo en Inicio.");
  aviso.append(crear("a", { class: "enlace-suelto", href: "#/modulos" }, "Ir a Mis módulos"));
  return aviso;
}

/** Barra de horas. Va siempre acompañada de los números escritos. */
export function crearBarra(etiqueta, hechos, minutos) {
  const barra = crear("progress", { class: "barra", "aria-label": etiqueta });
  actualizarBarra(barra, hechos, minutos);
  return barra;
}

function actualizarBarra(barra, hechos, minutos) {
  // El máximo de una barra no puede ser 0.
  barra.max = minutos || 1;
  barra.value = hechos;
}

/** «3 h de 10 h» o, si no hay un total, «3 h hechas». */
export function textoHoras(hechos, minutos) {
  if (!minutos) return hechos ? `${formatearDuracion(hechos)} hechas` : "Aún sin horas hechas";
  return `${formatearDuracion(hechos)} de ${formatearDuracion(minutos)}`;
}

/**
 * Fila con nombre, horas y barra. Con `id`, enlaza al plan de ese objetivo.
 * `texto` y `unidad` cambian las horas por otra medida, como los vasos.
 */
export function crearFila({ id, titulo, hechos, minutos, detalle, texto = textoHoras, unidad = "Horas" }) {
  const nombre = id
    ? crear("a", { class: "fila__enlace", href: `#/vision/${id}` }, titulo)
    : crear("p", { class: "fila__nombre" }, titulo);
  const fila = crear("li", { class: "fila" }, nombre);
  if (detalle) fila.append(crear("p", { class: "texto-suave" }, detalle));
  const medida = texto(hechos, minutos);
  if (medida) fila.append(crear("p", { class: "texto-suave" }, medida));
  // Sin un total no hay nada que llenar.
  if (minutos) fila.append(crearBarra(`${unidad} de ${titulo}`, hechos, minutos));
  return fila;
}
