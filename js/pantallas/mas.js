import { crear } from "../dom.js";
import { crearCabecera } from "./comunes.js";

const ENLACES = [
  { href: "#/modulos", nombre: "Mis módulos", detalle: "Elige qué quieres organizar." },
  { href: "#/estadisticas", nombre: "Estadísticas", detalle: "Tus horas por semana, mes y año." },
  { href: "#/ajustes", nombre: "Ajustes", detalle: "Horas máximas, calendario y tus datos." },
];

export function mostrarMas(contenedor) {
  const filas = ENLACES.map(({ href, nombre, detalle }) =>
    crear(
      "li",
      { class: "fila" },
      crear("a", { class: "fila__enlace", href }, nombre),
      crear("p", { class: "texto-suave" }, detalle),
    ),
  );
  contenedor.replaceChildren(
    crearCabecera(crear("h1", { tabindex: "-1" }, "Más"), []),
    crear("section", { class: "tarjeta" }, crear("ul", { class: "lista" }, ...filas)),
  );
}
