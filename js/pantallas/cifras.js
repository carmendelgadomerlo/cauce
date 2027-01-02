// «Ocultar cifras»: si los importes de «Mi dinero» se ven o no. Ocultos no están en la página, ni borrosos ni
// para los lectores de pantalla. Se recuerda en este dispositivo y no va a la cuenta ni a las copias.
import { crear, crearBoton } from "../dom.js";
import { formatearEuros } from "../plan/dinero.js";

const CLAVE = "cauce:cifras";
const PUNTOS = "••••";
// Sin almacenamiento, lo elegido vale hasta recargar.
let sinGuardar = {};

/** La demo lo recuerda aparte, y solo en esta pestaña. */
const guardadoDe = ({ esDemo }) => (esDemo ? sessionStorage : localStorage);
const quien = ({ esDemo }) => (esDemo ? "demo" : "propio");

/** La primera vez están ocultas. */
export function seVenCifras(almacen) {
  try {
    return guardadoDe(almacen).getItem(CLAVE) === "visibles";
  } catch {
    return sinGuardar[quien(almacen)] === "visibles";
  }
}

export function ponerCifras(almacen, visibles) {
  const valor = visibles ? "visibles" : "ocultas";
  try {
    guardadoDe(almacen).setItem(CLAVE, valor);
  } catch {
    sinGuardar = { ...sinGuardar, [quien(almacen)]: valor };
  }
}

/** Un importe o, si están ocultas, unos puntos. */
export const crearCifra = (visibles, centimos, { signo = false } = {}) =>
  visibles
    ? crear("span", { class: "cifra" }, formatearEuros(centimos, signo))
    : crear("span", { class: "cifra cifra--oculta" }, crear("span", { "aria-hidden": "true" }, PUNTOS), crear("span", { class: "solo-lectores" }, "Cifra oculta"));

/** Botón para verlas u ocultarlas. `alCambiar` recibe si ahora se ven. */
export function crearBotonCifras(almacen, alCambiar) {
  const visibles = seVenCifras(almacen);
  const boton = crearBoton(
    visibles ? "Ocultar cifras" : "Ver cifras",
    () => {
      ponerCifras(almacen, !visibles);
      alCambiar(!visibles);
    },
    "opcion",
  );
  boton.dataset.foco = "cifras";
  return boton;
}
