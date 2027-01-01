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

/** Como `crear`, pero para elementos de un dibujo SVG. */
export function crearSvg(etiqueta, atributos = {}, ...hijos) {
  const elemento = document.createElementNS("http://www.w3.org/2000/svg", etiqueta);
  for (const [nombre, valor] of Object.entries(atributos)) {
    elemento.setAttribute(nombre, valor);
  }
  elemento.append(...hijos);
  return elemento;
}

/** Crea un icono de línea a partir del trazo de un SVG. */
export function crearIcono(trazo, clase) {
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
  return crearSvg("svg", atributos, crearSvg("path", { d: trazo }));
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
  anterior: "M15 5l-7 7 7 7",
  siguiente: "M9 5l7 7-7 7",
  sumar: "M12 5v14M5 12h14",
  restar: "M5 12h14",
  ajustes: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  duplicar: "M9 9h11v11H9zM5 15H4V4h11v1",
  medias: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16v16M12 8h3.5M12 12h4.5M12 16h3.5",
  descargar: "M12 4v11M7 11l5 5 5-5M5 20h14",
  bajar: "M12 5v14M6 13l6 6 6-6",
};

/** Enlace con solo un icono. */
export function crearEnlaceIcono(icono, etiqueta, href) {
  return crear("a", { class: "boton-icono", href, "aria-label": etiqueta, title: etiqueta }, crearIcono(TRAZOS[icono], "boton-icono__dibujo"));
}

/** Botón con solo un icono. `etiqueta` es lo que leen los lectores de pantalla. */
export function crearBotonIcono(icono, etiqueta, alPulsar) {
  const boton = crearBoton(crearIcono(TRAZOS[icono], "boton-icono__dibujo"), alPulsar, "boton-icono");
  boton.setAttribute("aria-label", etiqueta);
  boton.title = etiqueta;
  return boton;
}
