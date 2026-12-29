import { crear } from "../dom.js";

// Estas pantallas llegan en la parte B del paso 4.
const PENDIENTES = ["Mis módulos", "Estadísticas", "Ajustes"];

export function mostrarMas(contenedor) {
  contenedor.replaceChildren(
    crear(
      "header",
      { class: "tarjeta cabecera" },
      crear("img", { src: "assets/logo/cauce-logo.svg", alt: "Cauce", width: "140", height: "39" }),
      crear("h1", { tabindex: "-1" }, "Más"),
    ),
    crear(
      "section",
      { class: "tarjeta" },
      crear(
        "ul",
        { class: "lista" },
        ...PENDIENTES.map((nombre) =>
          crear("li", { class: "proxima" }, crear("p", {}, nombre), crear("p", { class: "texto-suave" }, "Próximamente")),
        ),
      ),
    ),
  );
}
