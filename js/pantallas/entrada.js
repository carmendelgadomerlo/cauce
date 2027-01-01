import { crear, crearBoton } from "../dom.js";
import { crearCuadroEntrada } from "./cuadros.js";
import { ALTAS_ABIERTAS } from "../datos/conexion.js";
import { EN_PRUEBAS } from "./cuenta.js";
import { ocultarMensajes } from "./mensajes.js";

/** `hayDatos`: ya existen datos propios en este navegador. */
export function mostrarEntrada(contenedor, { hayDatos, empezar, verDemo }) {
  // Existe desde el principio, vacío, para que los lectores de pantalla anuncien el cambio.
  const mensaje = crear("p", { role: "status" });
  ocultarMensajes();

  const crearEnlace = (href, texto) => crear("a", { class: "boton boton--secundario", href }, texto);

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
      crearBoton(hayDatos ? "Seguir con mis datos" : "Seguir sin cuenta", alEmpezar),
      crearBoton("Ver demo", verDemo, "boton boton--secundario"),
      crearEnlace("#/iniciar-sesion", "Iniciar sesión"),
      ALTAS_ABIERTAS ? crearEnlace("#/crear-cuenta", "Crear cuenta") : "",
      mensaje,
      crear(
        "p",
        { class: "texto-suave" },
        "Sin cuenta, tus datos se guardan solo en este navegador, sin cifrar. Si borras los datos del navegador, se pierden. Puedes descargar una copia en Ajustes.",
      ),
      ALTAS_ABIERTAS ? "" : crear("p", { class: "texto-suave" }, EN_PRUEBAS),
    ),
  );
}
