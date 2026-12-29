// Piezas que comparten las pantallas.
import { crear } from "../dom.js";
import { formatearDuracion } from "../plan/duracion.js";

/**
 * Monta una pantalla: cabecera, carga, error con «Reintentar» y contenido.
 * - `lineas`: elementos que van bajo el título.
 * - `pedir`: función que devuelve los datos.
 * - `pintar`: recibe los datos y el título, y devuelve los elementos que se muestran.
 */
export async function montarPantalla(contenedor, { titulo, lineas = [], clase, cargando, error, pedir, pintar }) {
  // tabindex="-1" permite mover el foco al título desde el código.
  const h1 = crear("h1", { tabindex: "-1" }, titulo);
  const contenido = crear("div", { class: clase });
  contenedor.replaceChildren(crearCabecera(h1, lineas), contenido);

  async function cargar() {
    contenido.replaceChildren(crearCargando(cargando));
    let datos;
    try {
      datos = await pedir();
    } catch {
      contenido.replaceChildren(
        crearError(error, () => {
          // El botón desaparece: el foco pasa al título para no perderse.
          h1.focus();
          cargar();
        }),
      );
      return;
    }
    contenido.replaceChildren(...pintar(datos, h1));
  }

  await cargar();
}

export function crearCabecera(h1, lineas) {
  return crear(
    "header",
    { class: "tarjeta cabecera" },
    crear("img", { src: "assets/logo/cauce-logo.svg", alt: "Cauce", width: "140", height: "39" }),
    h1,
    ...lineas,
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
    crear("p", {}, "Comprueba la conexión y vuelve a intentarlo."),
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

/** Barra de horas. Va siempre acompañada de los números escritos. */
export function crearBarra(etiqueta, hechos, minutos) {
  const barra = crear("progress", { class: "barra", "aria-label": etiqueta });
  actualizarBarra(barra, hechos, minutos);
  return barra;
}

export function actualizarBarra(barra, hechos, minutos) {
  // El máximo de una barra no puede ser 0.
  barra.max = minutos || 1;
  barra.value = hechos;
}

export function textoHoras(hechos, minutos) {
  return `${formatearDuracion(hechos)} de ${formatearDuracion(minutos)}`;
}

/** Fila con nombre, horas y barra. Con `id`, enlaza al plan de ese objetivo. */
export function crearFila({ id, titulo, hechos, minutos, detalle }) {
  const nombre = id
    ? crear("a", { class: "fila__enlace", href: `#/vision/${id}` }, titulo)
    : crear("p", { class: "fila__nombre" }, titulo);
  const fila = crear("li", { class: "fila" }, nombre);
  if (detalle) fila.append(crear("p", { class: "texto-suave" }, detalle));
  fila.append(
    crear("p", { class: "texto-suave" }, textoHoras(hechos, minutos)),
    crearBarra(`Horas hechas: ${titulo}`, hechos, minutos),
  );
  return fila;
}
