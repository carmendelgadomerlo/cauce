// Pasa datos guardados con un formato anterior al actual. Nunca borra nada.
// Versión 1: hasta diciembre de 2026.
// Versión 2: nombre, frases, renovaciones, «Tus días», montaña, y autor y páginas de los libros.
// Versión 3: tomas de los suplementos, tareas sin tiempo, tablero, guardados y lista de la compra.
// Versión 4: modo y frecuencia de los pasos de skincare, y una sola antelación en los recordatorios,
// el resultado de cada día y la figura de deporte. Las respuestas de «Tus días» se quedan como elegidas a mano.
// Versión 5: el tablero, de metas.
// Versión 6: el tablero, en collage. La composición sale de una semilla y cada pieza tiene una etiqueta corta;
// su texto, su imagen y su objetivo no cambian. Las citas se pueden marcar como hechas.
// Versión 7: «Mi dinero», con sus cuentas y sus saldos. Lo anterior no cambia.
import { ANTELACION_INICIAL } from "../modulos/colecciones.js";
import { etiquetaCorta } from "../modulos/metas.js";
import { crearTablero } from "../plan/tablero.js";

export const VERSION = 7;

/** Módulos que nacieron apagados para quien ya tenía datos. Al actualizar se encienden una sola vez. */
export const MODULOS_NUEVOS = ["renovaciones", "dias"];

const esObjeto = (valor) => typeof valor === "object" && valor !== null && !Array.isArray(valor);
const LIBRO_NUEVO = { autor: "", paginasTotales: 0, paginaActual: 0 };
const PRIMERA_TOMA = "1";

/** Devuelve los datos en el formato actual. Si están dañados o son de otra versión, falla sin tocarlos. */
export function migrar(datos, vacios) {
  if (!esObjeto(datos) || ![1, 2, 3, 4, 5, 6, VERSION].includes(datos.version)) throw new Error("Versión de datos desconocida.");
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
  if (datos.version === VERSION) return completos;
  const alDia3 = datos.version < 3 ? aVersion3(completos) : completos;
  const alDia4 = datos.version < 4 ? aVersion4(alDia3) : alDia3;
  return datos.version < 6 ? aVersion6(alDia4) : alDia4;
}

function aVersion6(datos) {
  const conEtiqueta = (pieza) => ({ ...pieza, etiqueta: pieza.tipo === "foto" ? etiquetaCorta(pieza.texto, pieza.foto) : "" });
  const tableros = Object.entries(datos.tablero).map(([clave, { piezas }]) => [clave, { ...crearTablero(), piezas: piezas.map(conEtiqueta) }]);
  return { ...datos, tablero: Object.fromEntries(tableros) };
}

function aVersion4(datos) {
  return {
    ...datos,
    // Cada paso sigue siendo uno, con su rutina y sus días.
    skincare: datos.skincare.map((paso) => ({ modo: "", frecuencia: paso.dias.length === 7 ? "diaria" : "dias", veces: 0, ...paso })),
    // De varias antelaciones queda la mayor.
    renovaciones: datos.renovaciones.map(({ avisos = [], ...una }) => ({ antelacion: avisos.length ? String(Math.max(...avisos)) : ANTELACION_INICIAL, ...una })),
    // La clave de cada registro dice ahora también de qué rutina es. Lo demás no cambia.
    rutinas: cambiarRutinas(datos, "skincare", ({ clave, momento }) => `${clave}:${momento}`),
  };
}

/** Cambia la clave de los registros de un módulo, en todos los días. */
const cambiarRutinas = ({ rutinas }, modulo, claveNueva) =>
  Object.fromEntries(
    Object.entries(rutinas).map(([dia, lista]) => [dia, lista.map((rutina) => (rutina.modulo === modulo ? { ...rutina, clave: claveNueva(rutina) } : rutina))]),
  );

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
    rutinas: cambiarRutinas(datos, "suplementos", ({ clave }) => `${clave}:${PRIMERA_TOMA}`),
  };
}

/** Enciende los módulos nuevos. Si uno está apagado pero tiene datos, es que se apagó a propósito. */
function activarNuevos({ preferencias, renovaciones, animo }) {
  if (!Array.isArray(preferencias.modulos)) throw new Error("Los datos están dañados.");
  const usado = { renovaciones: renovaciones.length > 0, dias: Object.keys(animo).length > 0 };
  const novedades = MODULOS_NUEVOS.filter((id) => !preferencias.modulos.includes(id) && !usado[id]);
  return { ...preferencias, modulos: [...preferencias.modulos, ...novedades], novedades };
}
