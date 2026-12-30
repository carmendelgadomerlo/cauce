import { crear } from "../dom.js";
import { crearVolver, montarPantalla } from "./comunes.js";
import { crearListaModulos, crearListaProximos } from "./preferencias.js";

export function mostrarModulos(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Mis módulos",
    lineas: [
      crear("p", {}, "Activa solo lo que uses. Apagar un módulo lo oculta, pero no borra sus datos."),
      crearVolver("#/mas", "Más"),
    ],
    clase: "columnas",
    cargando: "Cargando tus módulos…",
    error: "No he podido cargar tus módulos",
    pedir: () => almacen.cargarPreferencias(),
    pintar: (preferencias) => [
      crear("section", { class: "tarjeta" }, crear("h2", {}, "Disponibles"), crearListaModulos(almacen, preferencias, { conConfigurar: true })),
      crear("section", { class: "tarjeta" }, crear("h2", {}, "Próximamente"), crearListaProximos()),
    ],
  });
}
