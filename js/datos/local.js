// Datos propios, guardados en este navegador: los de «sin cuenta» y, aparte, los de la cuenta.
import { crearDatosVacios } from "./almacen.js";
import { migrar, VERSION } from "./migrar.js";

export const CLAVE_DATOS = "cauce:datos";
/** Copia de los datos tal como estaban antes de cambiarlos de formato. */
const claveAnterior = (clave, version) => `${clave}:v${version}`;

/** `guardado` es localStorage. Se recibe por parámetro para poder probarlo sin navegador. */
export function crearPersistenciaLocal(guardado, clave = CLAVE_DATOS) {
  const escribir = (datos) => guardado.setItem(clave, JSON.stringify(datos));
  return {
    existe: () => guardado.getItem(clave) !== null,

    leer() {
      const texto = guardado.getItem(clave);
      if (texto === null) return crearDatosVacios();
      // Si no se entiende lo guardado, falla sin tocarlo: mejor un error que perder datos.
      const datos = JSON.parse(texto);
      const actuales = migrar(datos, crearDatosVacios());
      if (datos.version !== VERSION) {
        // Primero la copia. Si no se puede guardar, tampoco se escribe el formato nuevo.
        guardado.setItem(claveAnterior(clave, datos.version), texto);
        escribir(actuales);
      }
      return actuales;
    },

    escribir,
  };
}
