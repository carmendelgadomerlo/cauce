// Dibujos propios de Inicio: el vaso de agua y la figura de deporte. Son un adorno: el dato va siempre
// escrito al lado, así que los lectores de pantalla se los saltan.
import { crear, crearSvg } from "../dom.js";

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

/** La figura elegida haciendo ese deporte: un archivo de assets/deporte/. */
export const crearDeportista = (tipo, figura, clase = "") =>
  crear("img", { class: `deportista ${clase}`, src: `assets/deporte/${tipo}-${figura}.svg`, alt: "", width: 80, height: 96 });
