/**
 * Crea un elemento HTML. El texto se añade siempre como texto, nunca como HTML,
 * para que lo que escriba el usuario no pueda ejecutar código.
 */
export function crear(etiqueta, atributos = {}, ...hijos) {
  const elemento = document.createElement(etiqueta);
  for (const [nombre, valor] of Object.entries(atributos)) {
    elemento.setAttribute(nombre, valor);
  }
  elemento.append(...hijos);
  return elemento;
}

/** Crea un icono de línea a partir del trazo de un SVG. */
export function crearIcono(trazo, clase) {
  const espacio = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(espacio, "svg");
  const atributos = {
    class: clase,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "2",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  };
  for (const [nombre, valor] of Object.entries(atributos)) {
    svg.setAttribute(nombre, valor);
  }
  const linea = document.createElementNS(espacio, "path");
  linea.setAttribute("d", trazo);
  svg.append(linea);
  return svg;
}
