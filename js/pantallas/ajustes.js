import { crear, crearBoton } from "../dom.js";
import { aClave } from "../plan/fechas.js";
import { crearVolver, montarPantalla } from "./comunes.js";
import { mostrarError, mostrarMensaje } from "./mensajes.js";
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
      crearHorasMaximas(almacen, preferencias),
      crearCopia(almacen),
      crearPendiente("Calendario", "Podrás ver aquí tus citas de Google Calendar.", "Conectar calendario"),
      crearPendiente("Borrar mi cuenta", "Podrás borrar tu cuenta con todo su contenido. Antes te pediré confirmación.", "Borrar cuenta"),
      crear(
        "section",
        { class: "tarjeta" },
        crear("h2", {}, "Ir a otra parte"),
        crear(
          "ul",
          { class: "lista" },
          crear("li", {}, crear("a", { class: "enlace-suelto", href: "#/primeros-pasos" }, "Repetir los primeros pasos")),
          crear("li", {}, crear("a", { class: "enlace-suelto", href: "#/entrada" }, "Cambiar entre la demo y mis datos")),
        ),
      ),
    ],
  });
}

function crearCopia(almacen) {
  const boton = crearBoton("Descargar copia", async () => {
    try {
      descargar(await almacen.exportar(), `cauce-copia-${aClave(new Date())}.json`);
      mostrarMensaje("Copia descargada. Guárdala en un sitio seguro: no va cifrada.");
    } catch {
      mostrarError("No he podido preparar la copia. Vuelve a intentarlo.");
    }
  });
  boton.disabled = almacen.esDemo;
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Copia de mis datos"),
    crear("p", {}, "Tus datos están solo en este navegador. Descarga una copia de vez en cuando."),
    almacen.esDemo ? crear("p", { class: "texto-suave" }, "En la demo no hay datos tuyos que copiar.") : "",
    boton,
  );
}

function descargar(texto, nombre) {
  const direccion = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
  const enlace = crear("a", { href: direccion, download: nombre });
  enlace.click();
  // Se espera un poco para que el navegador empiece la descarga.
  setTimeout(() => URL.revokeObjectURL(direccion), 1000);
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
