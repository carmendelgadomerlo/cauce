// Recoloca las tareas de días pasados que quedaron sin hacer. Lo hace una vez al día.
// `datos.recolocacion` guarda qué se movió, para avisar, deshacer y no repetir:
//   { dia, deshecho, cambios: [{ id, fecha, minutos, partes: [{ id, fecha, minutos }] }] }
// `fecha` y `minutos` son los de antes de mover; `partes`, cómo ha quedado.
import { sumarDias } from "./fechas.js";
import { BLOQUE, minutosLibres, ORDEN_PRIORIDAD, repartir } from "./reparto.js";

const DIAS_SIN_OBJETIVO = 14;
const SIN_FECHA = "9999-12-31"; // Las tareas sin objetivo van detrás de las que tienen fecha límite.

export const crearRecolocacion = () => ({ dia: null, deshecho: false, cambios: [] });

const objetivoDe = (datos, tarea) => datos.objetivos.find((objetivo) => objetivo.id === tarea.objetivoId);

/** Tareas atrasadas, en orden: fecha límite, prioridad y antigüedad. */
function atrasadas(datos, hoy) {
  const orden = ({ objetivo, tarea }) => [
    objetivo?.fechaLimite ?? SIN_FECHA,
    ORDEN_PRIORIDAD[objetivo?.prioridad ?? "media"],
    tarea.fecha,
  ];
  return datos.tareas
    .filter((tarea) => tarea.fecha < hoy && !tarea.hecha)
    .map((tarea) => ({ tarea, objetivo: objetivoDe(datos, tarea) }))
    .sort((una, otra) => orden(una).join(" ").localeCompare(orden(otra).join(" ")));
}

/** Reparte una tarea en `dias` ([{ fecha, libre }]). Solo la parte si no cabe entera en ninguno. */
function buscarSitio(minutos, dias) {
  const entera = dias.find((dia) => dia.libre >= minutos);
  if (entera) return [{ fecha: entera.fecha, minutos }];

  const partes = [];
  let resto = minutos;
  for (const { fecha, libre } of dias) {
    let parte = Math.min(resto, libre);
    // Lo que quede para otro día tampoco puede ser menor que un bloque.
    if (resto - parte > 0 && resto - parte < BLOQUE) parte = resto - BLOQUE;
    if (parte < BLOQUE) continue;
    partes.push({ fecha, minutos: parte });
    resto -= parte;
    if (resto === 0) return partes.sort((una, otra) => una.fecha.localeCompare(otra.fecha));
  }
  return null;
}

/** Mueve las tareas atrasadas que caben. Las que no, se quedan como estaban. */
export function recolocar(datos, hoy, crearId) {
  const { cambios } = datos.recolocacion;
  const movidos = new Map(); // Minutos movidos a cada día, para no llenar el primero.
  let reparto = repartir(datos, hoy);

  for (const { tarea, objetivo } of atrasadas(datos, hoy)) {
    const hasta = objetivo?.fechaLimite ?? sumarDias(hoy, DIAS_SIN_OBJETIVO - 1);
    const dias = [...minutosLibres(datos, hoy, hasta)].map(([fecha, libre]) => {
      // Sus propios bloques le dejan sitio: la tarea ocupa parte de esas mismas horas.
      const deOtros = (reparto.porDia.get(fecha) ?? []).filter((bloque) => bloque.objetivoId !== objetivo?.id);
      return { fecha, libre: libre - deOtros.reduce((suma, bloque) => suma + bloque.minutos, 0) };
    });
    // Las de un objetivo se reparten entre los días que quedan; las demás, al primer hueco.
    if (objetivo) dias.sort((uno, otro) => (movidos.get(uno.fecha) ?? 0) - (movidos.get(otro.fecha) ?? 0));

    const sitio = buscarSitio(tarea.minutos, dias);
    if (!sitio) continue;

    const partes = sitio.map((parte, indice) => ({ id: indice ? crearId() : tarea.id, ...parte }));
    const nuevas = partes.map((parte) => ({ ...tarea, ...parte }));
    const probadas = datos.tareas.flatMap((una) => (una.id === tarea.id ? nuevas : [una]));
    const despues = repartir({ ...datos, tareas: probadas }, hoy);
    // Mover una tarea no puede hacer que un objetivo deje de llegar a tiempo.
    if (empeora(reparto, despues)) continue;

    datos.tareas = probadas;
    reparto = despues;
    cambios.push({ id: tarea.id, fecha: tarea.fecha, minutos: tarea.minutos, partes });
    for (const parte of partes) movidos.set(parte.fecha, (movidos.get(parte.fecha) ?? 0) + parte.minutos);
  }
}

/** Si a algún objetivo, salvo `menos`, le faltan más horas que antes. */
export const empeora = (antes, despues, menos = null) =>
  [...despues.falta].some(([id, minutos]) => id !== menos && minutos > (antes.falta.get(id) ?? 0));

/** Recoloca solo la primera vez de cada día. Devuelve si ha habido cambios. */
export function recolocarAlDia(datos, hoy, crearId) {
  if (datos.recolocacion.dia === hoy) return false;
  datos.recolocacion = { ...crearRecolocacion(), dia: hoy };
  recolocar(datos, hoy, crearId);
  return true;
}

/** Cambios que se pueden deshacer: los que nadie ha tocado después. */
export function cambiosVigentes(datos) {
  const tareas = new Map(datos.tareas.map((tarea) => [tarea.id, tarea]));
  return datos.recolocacion.cambios.filter(({ partes }) =>
    partes.every(({ id, fecha, minutos }) => {
      const tarea = tareas.get(id);
      return tarea && !tarea.hecha && tarea.fecha === fecha && tarea.minutos === minutos;
    }),
  );
}

/** Devuelve cada tarea a su día y une las que se partieron. Ese día no se vuelven a mover. */
export function deshacerRecolocacion(datos) {
  for (const { id, fecha, minutos, partes } of cambiosVigentes(datos)) {
    const sobran = new Set(partes.slice(1).map((parte) => parte.id));
    datos.tareas = datos.tareas.filter((tarea) => !sobran.has(tarea.id));
    Object.assign(datos.tareas.find((tarea) => tarea.id === id), { fecha, minutos });
  }
  datos.recolocacion = { ...datos.recolocacion, deshecho: true, cambios: [] };
}
