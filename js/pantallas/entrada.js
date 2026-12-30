import { crear, crearBoton } from "../dom.js";
import { crearCuadroEntrada } from "./cuadros.js";
import { ocultarMensajes } from "./mensajes.js";

/** `hayDatos`: ya existen datos propios en este navegador. */
export function mostrarEntrada(contenedor, { hayDatos, empezar, verDemo }) {
  // Existe desde el principio, vacío, para que los lectores de pantalla anuncien el cambio.
  const mensaje = crear("p", { role: "status" });
  ocultarMensajes();

  const crearPendiente = (nombre) =>
    crearBoton(
      nombre,
      () => {
        mensaje.textContent = `«${nombre}» aún no está disponible. Mientras tanto, puedes empezar en este navegador.`;
      },
      "boton boton--secundario",
    );

  const alEmpezar = () => {
    try {
      empezar();
    } catch {
      mensaje.textContent = "Este navegador no deja guardar datos. Puedes ver la demo o probar con otro.";
    }
  };

  contenedor.replaceChildren(
    crearCuadroEntrada(),
    crear(
      "section",
      { class: "tarjeta entrada" },
      crear(
        "h1",
        { tabindex: "-1" },
        crear("img", { src: "assets/logo/cauce-logo.svg", alt: "Cauce", width: "280", height: "78" }),
      ),
      crear("p", { class: "texto-grande" }, "Si el día se tuerce, tu plan vuelve a su cauce."),
      crearBoton(hayDatos ? "Seguir con mis datos" : "Empezar con mis datos", alEmpezar),
      crearBoton("Ver demo", verDemo, "boton boton--secundario"),
      crearPendiente("Crear cuenta"),
      crearPendiente("Iniciar sesión"),
      mensaje,
      crear(
        "p",
        { class: "texto-suave" },
        "Tus datos se guardan solo en este navegador, sin cifrar. Si borras los datos del navegador, se pierden. Puedes descargar una copia en Ajustes.",
      ),
    ),
  );
}
