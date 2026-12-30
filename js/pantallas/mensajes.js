import { crearBoton } from "../dom.js";

const SEGUNDOS_VISIBLE = 6;
const SEGUNDOS_DESHACER = 9;
let temporizador;

/** Mensaje breve al pie. Los errores se quedan hasta cerrarlos. */
function mostrar(texto, { esError = false, deshacer } = {}) {
  const zona = document.querySelector(esError ? "#errores" : "#mensajes");
  ocultarMensajes();
  zona.append(texto);
  if (esError) {
    zona.append(crearBoton("Cerrar", ocultarMensajes, "boton boton--secundario"));
    return;
  }
  if (deshacer) {
    const alDeshacer = async () => {
      ocultarMensajes();
      if (await intentar(deshacer)) mostrarMensaje("Deshecho.");
    };
    zona.append(crearBoton("Deshacer", alDeshacer, "boton boton--secundario"));
  }
  const esperar = () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(ocultarMensajes, (deshacer ? SEGUNDOS_DESHACER : SEGUNDOS_VISIBLE) * 1000);
  };
  // Mientras se tiene el ratón o el foco encima, no desaparece.
  zona.onpointerenter = zona.onfocusin = () => clearTimeout(temporizador);
  zona.onpointerleave = zona.onfocusout = esperar;
  esperar();
}

export function ocultarMensajes() {
  clearTimeout(temporizador);
  for (const zona of document.querySelectorAll("#mensajes, #errores")) {
    zona.onpointerenter = zona.onpointerleave = zona.onfocusin = zona.onfocusout = null;
    zona.replaceChildren();
  }
}

/** Con `deshacer`, una función, el mensaje lleva un botón para volver atrás. */
export const mostrarMensaje = (texto, deshacer) => mostrar(texto, { deshacer });
export const mostrarError = (texto) => mostrar(texto, { esError: true });

/** Ejecuta un guardado. Si falla, avisa, deshace lo que se veía y devuelve false. */
export async function intentar(accion, deshacer = () => {}) {
  try {
    await accion();
    return true;
  } catch {
    deshacer();
    mostrarError("No he podido guardar el cambio. Vuelve a intentarlo.");
    return false;
  }
}
