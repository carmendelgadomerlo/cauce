// Cuadros de Monet: uno por mes en las cabeceras y otro en la Entrada.
// Los títulos y la licencia están en assets/cuadros/CREDITOS.md.
import { crear } from "../dom.js";
import { aClave } from "../plan/fechas.js";

/** Nombre del cuadro de una fecha: su mes, de «01» a «12». */
export const cuadroDelMes = (fecha) => aClave(fecha).slice(5, 7);

/** El navegador elige la versión ligera o la grande según la pantalla. */
function crearCuadro(nombre, clase, sizes) {
  const ruta = (ancho) => `assets/cuadros/${nombre}-${ancho}.jpg`;
  // alt vacío: es un adorno y los lectores de pantalla se lo saltan.
  return crear("img", { class: clase, alt: "", sizes, srcset: `${ruta(800)} 800w, ${ruta(1400)} 1400w`, src: ruta(800) });
}

export const crearCuadroCabecera = () =>
  crearCuadro(cuadroDelMes(new Date()), "cabecera__cuadro", "(min-width: 64rem) 62rem, 100vw");

export const crearCuadroEntrada = () => crearCuadro("entrada", "entrada__cuadro", "100vw");
