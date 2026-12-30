// Cálculos a partir de los datos guardados. Sin DOM ni red.
import { contarVasos } from "../modulos/agua.js";
import { COLECCIONES } from "../modulos/colecciones.js";
import { aClave, deClave, diaSemana, limitesSemana, sumarDias } from "./fechas.js";
import { contarMarcadas, rutinasDe } from "./rutinas.js";

const estaActivo = (datos, modulo) => datos.preferencias.modulos.includes(modulo);

/** Lo que los módulos activos ponen en un día: deporte y lectura. */
export function actividadesPrevistas(datos, clave) {
  const actividades = [];
  if (estaActivo(datos, "deporte")) {
    for (const deporte of datos.deporte) {
      if (!deporte.dias.includes(diaSemana(clave))) continue;
      actividades.push({
        clave: `deporte:${deporte.id}`,
        modulo: "deporte",
        titulo: COLECCIONES.deporte.titulo(deporte),
        minutos: deporte.minutos,
        hecha: false,
      });
    }
  }
  if (estaActivo(datos, "libros")) {
    for (const libro of datos.libros) {
      if (libro.estado !== "leyendo" || (!libro.paginas && !libro.minutos)) continue;
      const cuanto = libro.paginas ? `${libro.paginas} ${libro.paginas === 1 ? "página" : "páginas"} de ` : "";
      actividades.push({
        clave: `libros:${libro.id}`,
        modulo: "libros",
        titulo: `Leer ${cuanto}«${libro.titulo}»`,
        minutos: libro.minutos,
        hecha: false,
      });
    }
  }
  return actividades;
}

/**
 * Pone al día las actividades guardadas de `clave` según la configuración actual.
 * Lo que ya está hecho no cambia. Los demás días quedan como estaban, así que
 * cambiar la configuración no altera el pasado. Devuelve si ha habido cambios.
 */
export function ponerAlDia(datos, clave) {
  const antes = datos.actividades[clave] ?? [];
  const hechas = antes.filter((actividad) => actividad.hecha);
  const nuevas = actividadesPrevistas(datos, clave).map(
    (prevista) => hechas.find((hecha) => hecha.clave === prevista.clave) ?? prevista,
  );
  const sueltas = hechas.filter((hecha) => !nuevas.includes(hecha));
  const despues = [...nuevas, ...sueltas];
  if (JSON.stringify(antes) === JSON.stringify(despues)) return false;
  datos.actividades[clave] = despues;
  return true;
}

/** Actividades de un día que pertenecen a módulos activos. */
export function actividadesDe(datos, clave) {
  return (datos.actividades[clave] ?? []).filter((actividad) => estaActivo(datos, actividad.modulo));
}

/** Minutos hechos de un objetivo: la suma de sus tareas marcadas. */
export function minutosHechos(datos, objetivo) {
  return datos.tareas
    .filter((tarea) => tarea.hecha && tarea.objetivoId === objetivo.id)
    .reduce((suma, tarea) => suma + tarea.minutos, 0);
}

const sumar = (lista) => ({
  minutos: lista.reduce((suma, una) => suma + una.minutos, 0),
  hechos: lista.reduce((suma, una) => suma + (una.hecha ? una.minutos : 0), 0),
});

/** Horas de la semana de `hoy`, por objetivo y sin objetivo. */
export function resumirSemana(datos, hoy) {
  const { lunes, domingo } = limitesSemana(hoy);
  const tareas = datos.tareas.filter((tarea) => tarea.fecha >= lunes && tarea.fecha <= domingo);
  const sueltas = tareas.filter((tarea) => !tarea.objetivoId);
  for (let dia = lunes; dia <= domingo; dia = sumarDias(dia, 1)) {
    sueltas.push(...(dia > hoy ? actividadesPrevistas(datos, dia) : actividadesDe(datos, dia)));
  }
  return {
    lunes,
    domingo,
    objetivos: datos.objetivos.map((objetivo) => ({
      id: objetivo.id,
      titulo: objetivo.titulo,
      ...sumar(tareas.filter((tarea) => tarea.objetivoId === objetivo.id)),
    })),
    sinObjetivo: sumar(sueltas),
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
    total.previstos += rutinas.length;
  }
  return total;
}

/** Horas, vasos, suplementos y pasos de skincare, previstos y hechos hasta `hoy`, por días, semanas y meses. */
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
    (tramo) => tramo.minutos + tramo.agua.previstos + tramo.suplementos.previstos + tramo.skincare.previstos > 0,
  );
  return hayDatos ? { semana, mes, anio } : null;
}
