// Dibujos propios de Inicio: el vaso de agua y quien hace deporte. Son un adorno: el dato va siempre
// escrito al lado, así que los lectores de pantalla se los saltan.
import { crearSvg } from "../dom.js";

const TRAZO = "#3b3147";
const linea = (d, ancho = 3) => crearSvg("path", { d, fill: "none", stroke: TRAZO, "stroke-width": ancho, "stroke-linecap": "round", "stroke-linejoin": "round" });
const suave = (d) => crearSvg("path", { d, fill: "none", stroke: "#d9785f", "stroke-width": 3.5, "stroke-linecap": "round", "stroke-linejoin": "round" });

/** Vaso lleno hasta `parte`, de 0 a 1. El agua sube desde `antes`, lo que había la última vez. */
export function crearVaso(parte, antes = parte) {
  // Se destapa por arriba: 8 % es el aire que queda con el vaso lleno.
  const tapar = (lleno) => `inset(${Math.round(100 - lleno * 92)}% 0 0 0)`;
  const agua = crearSvg("path", { class: "vaso__agua", d: "M7 6H41L36.5 54Q36 57 33 57H15Q12 57 11.5 54Z" });
  agua.style.clipPath = tapar(antes);
  if (antes !== parte) requestAnimationFrame(() => requestAnimationFrame(() => (agua.style.clipPath = tapar(parte))));
  return crearSvg(
    "svg",
    { class: "vaso", viewBox: "0 0 48 62", "aria-hidden": "true" },
    agua,
    crearSvg("path", { class: "vaso__borde", d: "M5 4H43L38 55Q37.5 59 33.5 59H14.5Q10.5 59 10 55Z" }),
    crearSvg("path", { class: "vaso__brillo", d: "M13 14L15.5 42" }),
  );
}

// La misma persona que sube la montaña, sin mochila ni bastón. Los pies están en el 0,0.
const PIERNAS = "M-3 -14L-5 0M3 -14L6 0";
const POSTURAS = {
  pesas: () => [
    linea(PIERNAS, 4),
    crearCuerpo(),
    crearSvg(
      "g",
      { class: "deportista__gesto deportista__gesto--pesas" },
      suave("M-5 -27L-12 -36L-11 -47M7 -27L14 -36L13 -47"),
      linea("M-19 -47H21", 2.5),
      crearSvg("path", { d: "M-19 -53V-41M21 -53V-41", stroke: "#4f6350", "stroke-width": 5, "stroke-linecap": "round" }),
    ),
  ],
  correr: () => [
    crearSvg(
      "g",
      { class: "deportista__gesto deportista__gesto--correr" },
      linea("M0 -14L-7 -7L-16 -10M1 -14L10 -10L8 0", 4),
      crearSvg("g", { transform: "rotate(9 0 -14)" }, crearCuerpo(), suave("M-5 -26L-12 -21L-8 -15M6 -26L12 -20L17 -25")),
    ),
  ],
  yoga: () => [
    linea("M-1 -14V0M2 -14L12 -10L1 -5", 4),
    crearCuerpo(),
    crearSvg("g", { class: "deportista__gesto deportista__gesto--yoga" }, suave("M-5 -27L-10 -39L1 -52L12 -39L7 -27")),
  ],
  pie: () => [
    linea(PIERNAS, 4),
    suave("M-5 -26L-10 -15"),
    crearCuerpo(),
    crearSvg("g", { class: "deportista__gesto deportista__gesto--pie" }, suave("M6 -26L12 -16")),
  ],
};
const POSTURA_DE = { funcional: "pesas", fuerza: "pesas", correr: "correr", yoga: "yoga" };

const crearCuerpo = () =>
  crearSvg(
    "g",
    {},
    crearSvg("rect", { x: -6, y: -30, width: 13, height: 18, rx: 6, fill: "#d9785f" }),
    crearSvg("circle", { cx: 1, cy: -37, r: 7, fill: "#f0c3a4" }),
    crearSvg("path", { d: "M-7 -38A8 8 0 0 1 9 -39Z", fill: TRAZO }),
  );

/** Alguien haciendo ese deporte, quieto. Con `gesto`, se mueve una sola vez. */
export function crearDeportista(tipo, gesto = false) {
  const postura = POSTURA_DE[tipo] ?? "pie";
  return crearSvg("svg", { class: `deportista ${gesto ? "deportista--gesto" : ""}`, viewBox: "-23 -56 48 58", "aria-hidden": "true" }, ...POSTURAS[postura]());
}
