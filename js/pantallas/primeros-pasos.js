import { crear } from "../dom.js";
import { montarPantalla } from "./comunes.js";
import { crearHorasMaximas, crearListaModulos, crearNombre } from "./preferencias.js";

export function mostrarPrimerosPasos(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Primeros pasos",
    lineas: [crear("p", {}, "Elige lo que te sirva. Podrás cambiarlo cuando quieras.")],
    clase: "columnas",
    cargando: "Cargando las opciones…",
    error: "No he podido cargar las opciones",
    pedir: () => almacen.cargarPreferencias(),
    pintar: (preferencias) => [
      crear("div", { class: "pila" }, crearNombre(almacen, preferencias), crearHorasMaximas(almacen, preferencias)),
      crear("section", { class: "tarjeta" }, crear("h2", {}, "¿Qué quieres organizar?"), crearListaModulos(almacen, preferencias)),
      crear("div", { class: "ancho-completo" }, crear("a", { class: "boton boton--ancho", href: "#/inicio" }, "Empezar")),
    ],
  });
}
