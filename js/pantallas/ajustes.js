import { crear } from "../dom.js";
import { crearVolver, montarPantalla } from "./comunes.js";
import { crearHorasMaximas } from "./preferencias.js";

export function mostrarAjustes(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Ajustes",
    lineas: [crearVolver("#/mas", "Más")],
    clase: "columnas",
    cargando: "Cargando tus ajustes…",
    error: "No he podido cargar tus ajustes",
    pedir: () => almacen.cargarPreferencias(),
    pintar: (preferencias) => [
      crearHorasMaximas(preferencias),
      crearPendiente("Calendario", "Podrás ver aquí tus citas de Google Calendar.", "Conectar calendario"),
      crearPendiente("Descargar mis datos", "Podrás guardar una copia de todo lo que hayas añadido.", "Descargar datos"),
      crearPendiente("Borrar mi cuenta", "Podrás borrar tu cuenta con todo su contenido. Antes te pediré confirmación.", "Borrar cuenta"),
      crear(
        "section",
        { class: "tarjeta" },
        crear("h2", {}, "Para probar"),
        crear(
          "ul",
          { class: "lista" },
          crear("li", {}, crear("a", { class: "enlace-suelto", href: "#/entrada" }, "Ver la entrada")),
          crear("li", {}, crear("a", { class: "enlace-suelto", href: "#/primeros-pasos" }, "Ver los primeros pasos")),
        ),
      ),
    ],
  });
}

function crearPendiente(titulo, texto, accion) {
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, titulo),
    crear("p", {}, texto),
    crear("p", { class: "texto-suave" }, "Aún no está disponible."),
    crear("button", { class: "boton", type: "button", disabled: "" }, accion),
  );
}
