// Pasa datos guardados con un formato anterior al actual. Nunca borra nada.
// Versión 1: hasta diciembre de 2026.
// Versión 2: nombre, frases, renovaciones, «Tus días», montaña, y autor y páginas de los libros.
// Versión 3: tomas de los suplementos, tareas sin tiempo, tablero, guardados y lista de la compra.
export const VERSION = 3;

/** Módulos que nacieron apagados para quien ya tenía datos. Al actualizar se encienden una sola vez. */
export const MODULOS_NUEVOS = ["renovaciones", "dias"];

const esObjeto = (valor) => typeof valor === "object" && valor !== null && !Array.isArray(valor);
const LIBRO_NUEVO = { autor: "", paginasTotales: 0, paginaActual: 0 };
const PRIMERA_TOMA = "1";

/** Devuelve los datos en el formato actual. Si están dañados o son de otra versión, falla sin tocarlos. */
export function migrar(datos, vacios) {
  if (!esObjeto(datos) || ![1, 2, VERSION].includes(datos.version)) throw new Error("Versión de datos desconocida.");
  if (!esObjeto(datos.preferencias)) throw new Error("Los datos están dañados.");
  for (const [campo, valor] of Object.entries(vacios)) {
    if (campo === "version" || datos[campo] === undefined) continue;
    const correcto = Array.isArray(valor) ? Array.isArray(datos[campo]) : esObjeto(datos[campo]);
    if (!correcto) throw new Error("Los datos están dañados.");
  }
  const completos = {
    ...vacios,
    ...datos,
    version: VERSION,
    preferencias: { ...vacios.preferencias, ...datos.preferencias },
  };
  return datos.version === VERSION ? completos : aVersion3(completos);
}

function aVersion3(datos) {
  return {
    ...datos,
    preferencias: activarNuevos(datos),
    tareas: datos.tareas.map((tarea) => ({ modo: "", ...tarea })),
    libros: datos.libros.map((libro) => ({ ...LIBRO_NUEVO, ...libro })),
    // El momento que tenía cada suplemento pasa a ser su única toma.
    suplementos: datos.suplementos.map(({ momento, ...suplemento }) => ({
      ...suplemento,
      tomas: [{ id: PRIMERA_TOMA, momento, hora: null }],
      reponer: false,
      quedan: 0,
      antelacion: "7",
    })),
    // Lo ya marcado se queda como estaba. Solo cambia la clave, que ahora dice también la toma.
    rutinas: Object.fromEntries(
      Object.entries(datos.rutinas).map(([dia, lista]) => [
        dia,
        lista.map((rutina) => (rutina.modulo === "suplementos" ? { ...rutina, clave: `${rutina.clave}:${PRIMERA_TOMA}` } : rutina)),
      ]),
    ),
  };
}

/** Enciende los módulos nuevos. Si uno está apagado pero tiene datos, es que se apagó a propósito. */
function activarNuevos({ preferencias, renovaciones, animo }) {
  if (!Array.isArray(preferencias.modulos)) throw new Error("Los datos están dañados.");
  const usado = { renovaciones: renovaciones.length > 0, dias: Object.keys(animo).length > 0 };
  const novedades = MODULOS_NUEVOS.filter((id) => !preferencias.modulos.includes(id) && !usado[id]);
  return { ...preferencias, modulos: [...preferencias.modulos, ...novedades], novedades };
}
