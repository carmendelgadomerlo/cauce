import { crear } from "../dom.js";
import { crearVolver, montarPantalla } from "./comunes.js";
import { crearListaModulos, crearListaProximos, crearOrdenTarjetas } from "./preferencias.js";

export function mostrarModulos(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Mis módulos",
    lineas: [
      crear("p", {}, "Activa solo lo que uses. Apagar un módulo lo oculta, pero no borra sus datos. Para configurarlos, entra desde Más o desde su tarjeta."),
      crearVolver("#/mas", "Más"),
    ],
    clase: "columnas",
    cargando: "Cargando tus módulos…",
    error: "No he podido cargar tus módulos",
    pedir: () => almacen.cargarPreferencias(),
    pintar: (preferencias, { recargar }) => [
      crear("section", { class: "tarjeta" }, crear("h2", {}, "Disponibles"), crearListaModulos(almacen, preferencias, (id) => recargar([`modulo-${id}`]))),
      crearOrdenTarjetas(almacen, preferencias, recargar),
      crear("section", { class: "tarjeta" }, crear("h2", {}, "Próximamente"), crearListaProximos()),
    ],
  });
}
