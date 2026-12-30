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

export function crearBoton(texto, alPulsar, clase = "boton") {
  const boton = crear("button", { class: clase, type: "button" }, texto);
  boton.addEventListener("click", alPulsar);
  return boton;
}

const TRAZOS = {
  editar: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  borrar: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  subir: "M12 19V5M6 11l6-6 6 6",
  bajar: "M12 5v14M6 13l6 6 6-6",
};

/** Botón con solo un icono. `etiqueta` es lo que leen los lectores de pantalla. */
export function crearBotonIcono(icono, etiqueta, alPulsar) {
  const boton = crearBoton(crearIcono(TRAZOS[icono], "boton-icono__dibujo"), alPulsar, "boton-icono");
  boton.setAttribute("aria-label", etiqueta);
  boton.title = etiqueta;
  return boton;
}
