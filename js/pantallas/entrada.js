import { crear } from "../dom.js";

export function mostrarEntrada(contenedor) {
  // Existe desde el principio, vacío, para que los lectores de pantalla anuncien el cambio.
  const mensaje = crear("p", { role: "status" });

  const crearPendiente = (nombre) => {
    const boton = crear("button", { class: "boton boton--secundario", type: "button" }, nombre);
    boton.addEventListener("click", () => {
      mensaje.textContent = `«${nombre}» aún no está disponible. Mientras tanto, puedes ver la demo.`;
    });
    return boton;
  };

  contenedor.replaceChildren(
    crear(
      "section",
      { class: "tarjeta entrada" },
      crear(
        "h1",
        { tabindex: "-1" },
        crear("img", { src: "assets/logo/cauce-logo.svg", alt: "Cauce", width: "280", height: "78" }),
      ),
      crear("p", { class: "texto-grande" }, "Si el día se tuerce, tu plan vuelve a su cauce."),
      crear("a", { class: "boton", href: "#/hoy" }, "Ver demo"),
      crearPendiente("Crear cuenta"),
      crearPendiente("Iniciar sesión"),
      mensaje,
    ),
  );
}
