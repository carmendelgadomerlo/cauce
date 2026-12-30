// Pasa datos guardados con un formato anterior al actual. Solo añade: nunca borra nada.
// Versión 1: hasta diciembre de 2026.
// Versión 2: nombre, frases, renovaciones, «Tus días», montaña, y autor y páginas de los libros.
export const VERSION = 2;

const esObjeto = (valor) => typeof valor === "object" && valor !== null && !Array.isArray(valor);
const LIBRO_NUEVO = { autor: "", paginasTotales: 0, paginaActual: 0 };

/** Devuelve los datos en el formato actual. Si están dañados o son de otra versión, falla sin tocarlos. */
export function migrar(datos, vacios) {
  if (!esObjeto(datos) || ![1, VERSION].includes(datos.version)) throw new Error("Versión de datos desconocida.");
  if (!esObjeto(datos.preferencias)) throw new Error("Los datos están dañados.");
  for (const [campo, valor] of Object.entries(vacios)) {
    if (campo === "version" || datos[campo] === undefined) continue;
    const correcto = Array.isArray(valor) ? Array.isArray(datos[campo]) : esObjeto(datos[campo]);
    if (!correcto) throw new Error("Los datos están dañados.");
  }
  const completos = { ...vacios, ...datos, version: VERSION };
  return {
    ...completos,
    preferencias: { ...vacios.preferencias, ...datos.preferencias },
    libros: completos.libros.map((libro) => ({ ...LIBRO_NUEVO, ...libro })),
  };
}
