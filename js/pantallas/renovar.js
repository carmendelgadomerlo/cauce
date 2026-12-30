// Añadir un recordatorio, desde Inicio o desde su apartado.
import { abrirEditor } from "./editor.js";

/** Abre el formulario. Devuelve { mensaje, deshacer }, o null si se cancela. */
export async function crearRenovacion(almacen, inicial = {}) {
  let id;
  const resultado = await abrirEditor(almacen, "renovaciones", inicial, {
    guardar: async (valores) => {
      id = await almacen.guardar("renovaciones", valores);
    },
  });
  return resultado ? { mensaje: "Recordatorio añadido.", deshacer: () => almacen.borrar("renovaciones", id) } : null;
}
