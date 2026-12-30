import { crearBoton } from "../dom.js";

const SEGUNDOS_VISIBLE = 6;
let temporizador;

/** Mensaje breve al pie. Los errores se quedan hasta cerrarlos. */
function mostrar(texto, esError) {
  const zona = document.querySelector(esError ? "#errores" : "#mensajes");
  clearTimeout(temporizador);
  ocultarMensajes();
  zona.append(texto);
  if (esError) zona.append(crearBoton("Cerrar", ocultarMensajes, "boton boton--secundario"));
  else temporizador = setTimeout(ocultarMensajes, SEGUNDOS_VISIBLE * 1000);
}

export function ocultarMensajes() {
  document.querySelector("#mensajes").replaceChildren();
  document.querySelector("#errores").replaceChildren();
}

export const mostrarMensaje = (texto) => mostrar(texto, false);
export const mostrarError = (texto) => mostrar(texto, true);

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
