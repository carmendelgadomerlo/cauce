// Cálculos a partir de los datos guardados. Sin DOM ni red.
import { contarVasos } from "../modulos/agua.js";
import { actividadesDe, actividadesPrevistas } from "./actividades.js";
import { paginasLeidas } from "./apuntes.js";
import { minutosHechosDe, minutosPrevistosDe } from "./duracion.js";
import { aClave, deClave, limitesSemana, sumarDias } from "./fechas.js";
import { bloquesDe, bloquesHechos, repartir } from "./reparto.js";
import { contarMarcadas, contarPrevistas, rutinasDe } from "./rutinas.js";

const estaActivo = (datos, modulo) => datos.preferencias.modulos.includes(modulo);

/** Minutos hechos de un objetivo: sus tareas y sus bloques marcados. */
export function minutosHechos(datos, objetivo) {
  return [...datos.tareas.filter((tarea) => tarea.hecha), ...bloquesHechos(datos)]
    .filter((uno) => uno.objetivoId === objetivo.id)
    .reduce((suma, tarea) => suma + tarea.minutos, 0);
}

const sumar = (lista) => ({
  minutos: lista.reduce((suma, una) => suma + minutosPrevistosDe(una), 0),
  hechos: lista.reduce((suma, una) => suma + minutosHechosDe(una), 0),
});

/** Horas de la semana de `hoy`, por objetivo y sin objetivo. */
export function resumirSemana(datos, hoy) {
  const { lunes, domingo } = limitesSemana(hoy);
  const reparto = repartir(datos, hoy);
  const elementos = datos.tareas.filter((tarea) => tarea.fecha >= lunes && tarea.fecha <= domingo);
  for (let dia = lunes; dia <= domingo; dia = sumarDias(dia, 1)) {
    if (dia > hoy) elementos.push(...actividadesPrevistas(datos, dia), ...bloquesDe(datos, reparto, dia));
    else elementos.push(...actividadesDe(datos, dia));
  }
  const objetivos = new Set(datos.objetivos.map((objetivo) => objetivo.id));
  return {
    lunes,
    domingo,
    objetivos: datos.objetivos.map((objetivo) => ({
      id: objetivo.id,
      titulo: objetivo.titulo,
      ...sumar(elementos.filter((elemento) => elemento.objetivoId === objetivo.id)),
    })),
    sinObjetivo: sumar(elementos.filter((elemento) => !objetivos.has(elemento.objetivoId))),
  };
}

/**
 * Vasos hechos y previstos entre dos días. Suma vaso a vaso: 3 de 6 es la mitad, no un cero.
 * Un día en que no se abrió la app no cuenta, porque no se sabe qué pasó.
 */
function sumarAgua(datos, desde, hasta) {
  const total = { hechos: 0, previstos: 0 };
  if (!estaActivo(datos, "agua")) return total;
  for (const [clave, vasos] of Object.entries(datos.agua.dias)) {
    if (clave < desde || clave > hasta) continue;
    total.hechos += contarVasos(vasos);
    total.previstos += vasos.length;
  }
  return total;
}

/** Igual que el agua, pero con las rutinas de un módulo: 1 de 2 es la mitad. */
function sumarRutinas(datos, modulo, desde, hasta) {
  const total = { hechos: 0, previstos: 0 };
  for (const clave of Object.keys(datos.rutinas)) {
    if (clave < desde || clave > hasta) continue;
    const rutinas = rutinasDe(datos, clave, modulo);
    total.hechos += contarMarcadas(rutinas);
    total.previstos += contarPrevistas(rutinas);
  }
  return total;
}

/** Tareas sin duración: se cuentan, porque no suman horas. */
function contarSinTiempo(elementos) {
  const tareas = elementos.filter((uno) => !uno.modulo && !uno.minutos);
  return { hechos: tareas.filter(({ hecha }) => hecha).length, previstos: tareas.length };
}

/** Páginas de los libros. Lo leído de más no se compara con lo previsto: sube los dos. */
function sumarPaginas(elementos) {
  const total = { hechos: 0, previstos: 0 };
  for (const actividad of elementos.filter(({ modulo }) => modulo === "libros")) {
    total.hechos += paginasLeidas(actividad);
    total.previstos += Math.max(actividad.paginas ?? 0, paginasLeidas(actividad));
  }
  return total;
}

/** Horas, tareas sin tiempo, páginas, vasos, suplementos y pasos de skincare, previstos y hechos hasta `hoy`, por días, semanas y meses. */
export function resumirEstadisticas(datos, hoy) {
  const porDia = new Map();
  const apuntar = (clave, lista) => porDia.set(clave, [...(porDia.get(clave) ?? []), ...lista]);
  for (const tarea of datos.tareas) apuntar(tarea.fecha, [tarea]);
  for (const clave of Object.keys(datos.actividades)) apuntar(clave, actividadesDe(datos, clave));

  const entre = (desde, hasta) => {
    const lista = [];
    for (const [clave, elementos] of porDia) {
      if (clave >= desde && clave <= hasta && clave <= hoy) lista.push(...elementos);
    }
    const fin = hasta < hoy ? hasta : hoy;
    return {
      fecha: desde,
      ...sumar(lista),
      sinTiempo: contarSinTiempo(lista),
      paginas: sumarPaginas(lista),
      agua: sumarAgua(datos, desde, fin),
      suplementos: sumarRutinas(datos, "suplementos", desde, fin),
      skincare: sumarRutinas(datos, "skincare", desde, fin),
    };
  };

  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6)).map((dia) => entre(dia, dia));
  const mes = [27, 20, 13, 6].map((dias) => entre(sumarDias(hoy, -dias), sumarDias(hoy, 6 - dias)));
  const actual = deClave(hoy);
  const anio = Array.from({ length: 12 }, (_, i) => {
    const primero = new Date(actual.getFullYear(), actual.getMonth() - 11 + i, 1);
    const ultimo = new Date(primero.getFullYear(), primero.getMonth() + 1, 0);
    return entre(aClave(primero), aClave(ultimo));
  });

  const hayDatos = [...semana, ...mes, ...anio].some(
    ({ minutos, sinTiempo, paginas, agua, suplementos, skincare }) =>
      minutos + [sinTiempo, paginas, agua, suplementos, skincare].reduce((suma, { previstos }) => suma + previstos, 0) > 0,
  );
  return hayDatos ? { semana, mes, anio } : null;
}
