// Cuadros de Monet: uno por mes, de fondo y en las cabeceras, y otro en la Entrada.
// Los títulos y la licencia están en assets/cuadros/CREDITOS.md.
import { crear } from "../dom.js";
import { aClave } from "../plan/fechas.js";

/** Nombre del cuadro de una fecha: su mes, de «01» a «12». */
export const cuadroDelMes = (fecha) => aClave(fecha).slice(5, 7);

/**
 * Los meses que no llegan a 4,5:1 con el velo de css/variables.css llevan el suyo. Lo vigila
 * tests/contraste.test.js, con los colores medidos de cada cuadro.
 */
export const VELOS = { "03": 0.54, "07": 0.54 };

/** El navegador elige la versión ligera o la grande según la pantalla. */
function crearCuadro(nombre, clase, sizes) {
  const ruta = (ancho) => `assets/cuadros/${nombre}-${ancho}.jpg`;
  // alt vacío: es un adorno y los lectores de pantalla se lo saltan.
  return crear("img", { class: clase, alt: "", sizes, srcset: `${ruta(800)} 800w, ${ruta(1400)} 1400w`, src: ruta(800) });
}

/**
 * El cuadro del mes, fijo detrás de toda la app. El velo crema va en css/base.css.
 * Aquí no elige el navegador: en el móvil basta con la versión ligera, aunque su pantalla tenga más puntos.
 */
export function crearFondo(fecha = new Date()) {
  const mes = cuadroDelMes(fecha);
  const ruta = (ancho) => `assets/cuadros/${mes}-${ancho}.jpg`;
  const fondo = crear("picture", { class: "fondo", "aria-hidden": "true" }, crear("source", { media: "(max-width: 47.99rem)", srcset: ruta(800) }), crear("img", { src: ruta(1400), alt: "" }));
  if (VELOS[mes]) fondo.style.setProperty("--velo", VELOS[mes]);
  return fondo;
}

export const crearCuadroCabecera = (fecha = new Date()) => crearCuadro(cuadroDelMes(fecha), "cabecera__cuadro", "100vw");

export const crearCuadroEntrada = (clase = "entrada__cuadro") => crearCuadro("entrada", clase, "100vw");
