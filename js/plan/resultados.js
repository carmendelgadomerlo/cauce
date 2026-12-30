// Qué se hizo cada día, para «Tus días». Sin DOM ni red.
// `datos.resultados` = { desde, dias: { "2026-12-30": [{ modulo, hecho, previsto }] } }
// Al terminar un día se guarda su resultado: así, cambiar después la configuración no altera el pasado.
// `desde` es el primer día en que la app los guardó. De los anteriores solo se calcula lo que se sabe.
import { contarVasos } from "../modulos/agua.js";
import { paginasLeidas } from "./apuntes.js";
import { minutosHechosDe, minutosPrevistosDe } from "./duracion.js";
import { contarMarcadas, contarPrevistas } from "./rutinas.js";

export const crearResultados = () => ({ desde: null, dias: {} });

/** Suma lo hecho y lo previsto. Hacer de más sube los dos: nunca pasa del total. */
const sumar = (lista, hechoDe, previstoDe) => ({
  hecho: lista.reduce((suma, uno) => suma + hechoDe(uno), 0),
  previsto: lista.reduce((suma, uno) => suma + previstoDe(uno), 0),
});
const actividades = (datos, dia, modulo) => (datos.actividades[dia] ?? []).filter((una) => una.modulo === modulo);
const enMinutos = (modulo) => (datos, dia) => sumar(actividades(datos, dia, modulo), minutosHechosDe, minutosPrevistosDe);
const enRutinas = (modulo) => (datos, dia) => {
  const suyas = (datos.rutinas[dia] ?? []).filter((una) => una.modulo === modulo);
  return { hecho: contarMarcadas(suyas), previsto: contarPrevistas(suyas) };
};

// Cómo se mide cada módulo, en el orden en que se cuenta. Lo que ese día se movió a otro, se aligeró o se
// dejó para más tarde ya no está en su lista, así que no resta.
const MEDIDAS = {
  deporte: enMinutos("deporte"),
  plan: (datos, dia) => sumar(datos.tareas.filter(({ fecha }) => fecha === dia), ({ hecha }) => Number(hecha), () => 1),
  vision: enMinutos("vision"), // horas de los objetivos
  proyectos: (datos, dia) => ({ hecho: enMinutos("proyectos")(datos, dia).hecho, previsto: 0 }), // Se cuenta, pero no estaba previsto.
  suplementos: enRutinas("suplementos"),
  skincare: enRutinas("skincare"),
  agua: (datos, dia) => {
    const vasos = datos.agua.dias[dia] ?? [];
    return { hecho: contarVasos(vasos), previsto: vasos.length };
  },
  libros: (datos, dia) => sumar(actividades(datos, dia, "libros"), paginasLeidas, (una) => Math.max(una.paginas ?? 0, paginasLeidas(una))),
  // Hacer un recordatorio suma. No hacerlo no resta: sigue pendiente.
  renovaciones: (datos, dia) => {
    const hechos = datos.renovaciones.flatMap(({ historial }) => historial).filter(({ hecha }) => hecha === dia).length;
    return { hecho: hechos, previsto: hechos };
  },
};
export const MODULOS_MEDIDOS = Object.keys(MEDIDAS);

const tieneAlgo = ({ hecho, previsto }) => hecho > 0 || previsto > 0;
const medir = (datos, dia, modulo) => ({ modulo, ...MEDIDAS[modulo](datos, dia) });

/** Lo hecho y lo previsto de un día en cada módulo activo. */
const medirDia = (datos, dia) =>
  MODULOS_MEDIDOS.filter((modulo) => datos.preferencias.modulos.includes(modulo))
    .map((modulo) => medir(datos, dia, modulo))
    .filter(tieneAlgo);

/**
 * Guarda el resultado de los días ya terminados que no lo tengan. Va antes de recolocar las tareas, para
 * que cuenten las que se quedaron sin hacer. Devuelve si ha cambiado algo.
 */
export function cerrarDias(datos, hoy) {
  const { resultados } = datos;
  const primeraVez = !resultados.desde;
  resultados.desde ??= hoy;
  const conLista = new Set([...Object.keys(datos.actividades), ...Object.keys(datos.rutinas), ...Object.keys(datos.agua.dias)]);
  const conTareas = datos.tareas.map(({ fecha }) => fecha);
  let hayCambios = primeraVez;
  for (const dia of new Set([...conLista, ...conTareas])) {
    if (dia >= hoy || resultados.dias[dia]) continue;
    // De antes de guardar resultados, sin las listas de ese día no se sabe qué quedó sin hacer.
    resultados.dias[dia] = dia >= resultados.desde || conLista.has(dia) ? medirDia(datos, dia) : [];
    hayCambios = true;
  }
  return hayCambios;
}

/** Tras corregir algo de un día ya cerrado, vuelve a medir solo ese módulo, con lo que tenía previsto. */
export function corregirDia(datos, dia, modulo) {
  const antes = datos.resultados.dias[dia];
  if (!antes) return;
  const partes = [...antes.filter((una) => una.modulo !== modulo), medir(datos, dia, modulo)].filter(tieneAlgo);
  datos.resultados.dias[dia] = partes.sort((una, otra) => MODULOS_MEDIDOS.indexOf(una.modulo) - MODULOS_MEDIDOS.indexOf(otra.modulo));
}

const CASI_TODO = 0.75;
const BUENA_PARTE = 0.4;

/**
 * Color de un día: "genial" (casi todo), "bien" (buena parte), "regular" (algo) o null, sin color.
 * Cada módulo con algo previsto pesa lo mismo y vale la parte hecha, de 0 a 1.
 */
export function colorDe(partes) {
  const previstas = partes.filter(({ previsto }) => previsto > 0);
  if (!previstas.length || !previstas.some(({ hecho }) => hecho > 0)) return null;
  const media = previstas.reduce((suma, { hecho, previsto }) => suma + Math.min(1, hecho / previsto), 0) / previstas.length;
  return media >= CASI_TODO ? "genial" : media >= BUENA_PARTE ? "bien" : "regular";
}

/** Todos los días con algo que contar: { dia: { color, elegido, partes } }. Lo elegido a mano manda. */
export function resultadosHasta(datos, hoy) {
  const partesDe = { ...datos.resultados.dias, [hoy]: medirDia(datos, hoy) };
  const dias = {};
  for (const dia of new Set([...Object.keys(partesDe), ...Object.keys(datos.animo)])) {
    const partes = partesDe[dia] ?? [];
    const elegido = datos.animo[dia] ?? null;
    const color = elegido ?? colorDe(partes);
    if (color || partes.some(({ hecho }) => hecho > 0)) dias[dia] = { color, elegido, partes };
  }
  return dias;
}
