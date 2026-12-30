// Datos propios, guardados en este navegador.
import { crearDatosVacios } from "./almacen.js";
import { migrar, VERSION } from "./migrar.js";

const CLAVE = "cauce:datos";
/** Copia de los datos tal como estaban antes de cambiarlos de formato. No se borra nunca. */
const claveAnterior = (version) => `${CLAVE}:v${version}`;

/** `guardado` es localStorage. Se recibe por parámetro para poder probarlo sin navegador. */
export function crearPersistenciaLocal(guardado) {
  const escribir = (datos) => guardado.setItem(CLAVE, JSON.stringify(datos));
  return {
    existe: () => guardado.getItem(CLAVE) !== null,

    leer() {
      const texto = guardado.getItem(CLAVE);
      if (texto === null) return crearDatosVacios();
      // Si no se entiende lo guardado, falla sin tocarlo: mejor un error que perder datos.
      const datos = JSON.parse(texto);
      const actuales = migrar(datos, crearDatosVacios());
      if (datos.version !== VERSION) {
        // Primero la copia. Si no se puede guardar, tampoco se escribe el formato nuevo.
        guardado.setItem(claveAnterior(datos.version), texto);
        escribir(actuales);
      }
      return actuales;
    },

    escribir,
  };
}
