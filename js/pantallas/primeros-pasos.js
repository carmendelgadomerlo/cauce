import { crear } from "../dom.js";
import { montarPantalla } from "./comunes.js";
import { crearHorasMaximas, crearListaModulos } from "./preferencias.js";

export function mostrarPrimerosPasos(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Primeros pasos",
    lineas: [crear("p", {}, "Elige lo que te sirva. Podrás cambiarlo cuando quieras.")],
    clase: "columnas",
    cargando: "Cargando las opciones…",
    error: "No he podido cargar las opciones",
    pedir: () => almacen.cargarPreferencias(),
    pintar: (preferencias) => [
      crear("section", { class: "tarjeta" }, crear("h2", {}, "¿Qué quieres organizar?"), crearListaModulos(almacen, preferencias)),
      crear(
        "div",
        { class: "pila" },
        crearHorasMaximas(almacen, preferencias),
        crear("div", { class: "tarjeta" }, crear("a", { class: "boton boton--ancho", href: "#/hoy" }, "Empezar")),
      ),
    ],
  });
}
