// Recordatorios (en los datos, `renovaciones`): lo que caduca, se repite, tiene un plazo o no se quiere
// olvidar. Sin DOM ni red. Sin fecha todavía, `fecha` es null. `antelacion`: cuántos días antes sale en
// «Cuando puedas», donde sigue hasta marcarlo. `pospuesto`: hasta qué día no sale en Inicio.
// Cada una guarda `fecha` (y `fin`, si es un periodo) y el día del mes que le toca (`dia`, `diaFin`):
// así una del día 31 pasa por el 28 de febrero y vuelve al 31 en marzo.
import { deClave, sumarDias } from "./fechas.js";

const LIMITE = 5000; // Repeticiones que se calculan como mucho.
const CATEGORIAS_CON_TOTAL = ["facturas", "suscripciones"];

const diaDe = (clave) => Number(clave.slice(8));

/** Días de calendario entre dos fechas. Negativo si `clave` ya ha pasado. */
export function diasHasta(clave, hoy) {
  const enDias = (una) => {
    const [anio, mes, dia] = una.split("-").map(Number);
    return Date.UTC(anio, mes - 1, dia) / 86_400_000;
  };
  return enDias(clave) - enDias(hoy);
}

/** Cada cuántos meses se repite. 0 si no se repite. */
const mesesDe = ({ repeticion, anios }) => (repeticion === "anios" ? anios * 12 : Number(repeticion) || 0);

/** Suma meses a una fecha y va al día `dia` o, si ese mes es más corto, al último. */
export function sumarMeses(clave, meses, dia = diaDe(clave)) {
  const [anio, mes] = clave.split("-").map(Number);
  const total = anio * 12 + mes - 1 + meses;
  const primero = `${String(Math.floor(total / 12)).padStart(4, "0")}-${String((total % 12) + 1).padStart(2, "0")}-01`;
  const base = deClave(primero);
  const ultimo = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  return sumarDias(primero, Math.min(dia, ultimo) - 1);
}

/** Día del mes que se recuerda. Si la fecha es solo el recorte de un mes corto, sigue el anterior. */
function recordarDia(clave, anterior) {
  if (!clave) return null;
  return anterior && sumarMeses(clave, 0, anterior) === clave ? anterior : diaDe(clave);
}

/** Añade a una renovación los días que se recuerdan. `anterior` es como estaba antes, si existía. */
export const conDias = (renovacion, anterior = {}) => ({
  ...renovacion,
  dia: recordarDia(renovacion.fecha, anterior.dia),
  diaFin: recordarDia(renovacion.fin, anterior.diaFin),
});

/** Fechas de la repetición número `numero`, contada desde la prevista. */
const repetir = (renovacion, numero) => {
  const meses = mesesDe(renovacion) * numero;
  return {
    fecha: sumarMeses(renovacion.fecha, meses, renovacion.dia),
    fin: renovacion.fin ? sumarMeses(renovacion.fin, meses, renovacion.diaFin) : null,
  };
};

/** La siguiente, calculada desde la fecha prevista. Null si no se repite. */
export const siguienteDe = (renovacion) => (renovacion.fecha && mesesDe(renovacion) ? repetir(renovacion, 1) : null);

/** La primera repetición que no ha pasado, y cuántas quedan por el camino. Null si no se repite. */
export function proximaSinPasar(renovacion, hoy) {
  if (!renovacion.fecha || !mesesDe(renovacion)) return null;
  for (let numero = 1; numero < LIMITE; numero += 1) {
    const una = repetir(renovacion, numero);
    if ((una.fin ?? una.fecha) >= hoy) return { ...una, saltadas: numero - 1 };
  }
  return null;
}

/** "adelante", "cerca", "hoy", "abierto", "pasada", "sin-fecha" o "hecha". */
export function estadoDe({ fecha, fin, antelacion, hecha }, hoy) {
  if (hecha) return "hecha";
  if (!fecha) return "sin-fecha";
  if ((fin ?? fecha) < hoy) return "pasada";
  if (fin && fecha <= hoy) return "abierto";
  if (fecha === hoy) return "hoy";
  return diasHasta(fecha, hoy) <= Number(antelacion) ? "cerca" : "adelante";
}

/** El día que importa: el fin de un plazo ya abierto o, si no, la fecha. */
export const diaClave = ({ fecha, fin }, hoy) => (fin && fecha <= hoy ? fin : fecha);

const ordenDe = (renovacion, hoy) => diaClave(renovacion, hoy) ?? "9999";

export const ordenarRenovaciones = (renovaciones, hoy) =>
  [...renovaciones].sort((una, otra) => ordenDe(una, hoy).localeCompare(ordenDe(otra, hoy)));

export const estaPospuesta = ({ pospuesto }, hoy) => Boolean(pospuesto) && pospuesto > hoy;

/**
 * Lo que enseña Inicio. `hoy`: los que ya tocan, por fecha y con los pasados delante. `proximos`: los
 * `cuantos` siguientes. `faltan`: los demás que tienen fecha, también los dejados para más tarde.
 */
export function recordatoriosDeInicio(renovaciones, hoy, cuantos) {
  const pendientes = ordenarRenovaciones(renovaciones.filter((una) => !una.hecha && una.fecha), hoy);
  const visibles = pendientes.filter((una) => !estaPospuesta(una, hoy));
  const deHoy = visibles.filter((una) => estadoDe(una, hoy) !== "adelante");
  const proximos = visibles.filter((una) => !deHoy.includes(una)).slice(0, cuantos);
  return { hoy: deHoy, proximos, faltan: pendientes.length - deHoy.length - proximos.length };
}

/** Marca una como hecha. `proxima`, { fecha, fin }, es la siguiente que se ha confirmado, o null. */
export function marcarHecha(renovacion, hoy, proxima) {
  const { fecha, fin, dia, diaFin } = renovacion;
  renovacion.historial.push({ fecha, fin, dia, diaFin, hecha: hoy });
  delete renovacion.pospuesto;
  if (proxima) Object.assign(renovacion, conDias({ fecha: proxima.fecha, fin: proxima.fin }, renovacion));
  else renovacion.hecha = true;
}

/** Deshace la última vez que se marcó como hecha. */
export function deshacerHecha(renovacion) {
  const ultima = renovacion.historial.pop();
  if (!ultima) throw new Error("No hay nada que deshacer.");
  const { hecha, ...antes } = ultima;
  Object.assign(renovacion, antes, { hecha: false });
}

/** Fechas de una renovación entre dos días, con sus repeticiones: [{ fecha, tipo }]. */
export function ocurrencias(renovacion, desde, hasta) {
  if (renovacion.hecha || !renovacion.fecha) return [];
  const encontradas = [];
  const seRepite = mesesDe(renovacion) > 0;
  for (let numero = 0; numero < LIMITE; numero += 1) {
    const { fecha, fin } = repetir(renovacion, numero);
    if (fecha > hasta) break;
    if (fecha >= desde) encontradas.push({ fecha, tipo: fin ? "abre" : "vence" });
    if (fin && fin >= desde && fin <= hasta) encontradas.push({ fecha: fin, tipo: "cierra" });
    if (!seRepite) break;
  }
  return encontradas;
}

/** Céntimos al mes, de media, de las facturas y suscripciones que se repiten. */
export const totalMensual = (renovaciones) =>
  Math.round(
    renovaciones
      .filter((una) => !una.hecha && una.importe && mesesDe(una) && CATEGORIAS_CON_TOTAL.includes(una.categoria))
      .reduce((suma, una) => suma + una.importe / mesesDe(una), 0),
  );
