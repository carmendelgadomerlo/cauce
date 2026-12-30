// Datos propios, guardados en este navegador.
import { crearDatosVacios, VERSION } from "./almacen.js";

const CLAVE = "cauce:datos";

/** `guardado` es localStorage. Se recibe por parámetro para poder probarlo sin navegador. */
export function crearPersistenciaLocal(guardado) {
  return {
    existe: () => guardado.getItem(CLAVE) !== null,

    leer() {
      const texto = guardado.getItem(CLAVE);
      if (texto === null) return crearDatosVacios();
      // Si no se entiende lo guardado, falla sin tocarlo: mejor un error que perder datos.
      const datos = JSON.parse(texto);
      if (datos?.version !== VERSION) throw new Error("Versión de datos desconocida.");
      return { ...crearDatosVacios(), ...datos };
    },

    escribir: (datos) => guardado.setItem(CLAVE, JSON.stringify(datos)),
  };
}
