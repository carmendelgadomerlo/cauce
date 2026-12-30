// Qué se puede hacer cuando las horas de un objetivo no caben. Aquí solo se calcula:
// la app no cambia nada hasta que se elige una opción.
import { sumarDias } from "./fechas.js";
import { empeora, esDemasiadoLarga, recolocar } from "./recolocacion.js";
import { BLOQUE, ORDEN_PRIORIDAD, repartir } from "./reparto.js";
import { minutosHechos } from "./resumen.js";

const MAXIMO_DIARIO = 720; // El mayor que se puede elegir en Ajustes.
const DIAS_DE_MAS = 730;

const campoDe = (objetivo) => (objetivo.minutos ? "minutos" : "minutosSemana");

/** Copia de los datos con la opción aplicada. No cambia los originales. */
export function aplicarOpcion(datos, opcion) {
  if (opcion.tipo === "maximo") {
    return { ...datos, preferencias: { ...datos.preferencias, maximoDiario: opcion.despues } };
  }
  return {
    ...datos,
    objetivos: datos.objetivos.map((objetivo) =>
      objetivo.id === opcion.objetivoId ? { ...objetivo, [opcion.campo]: opcion.despues } : objetivo,
    ),
  };
}

/** Primer paso de 1 a `ultimo` que sirve, o null. Va doblando y luego afina, para probar pocos. */
function primerPaso(ultimo, sirve) {
  if (ultimo < 1) return null;
  let no = 0;
  let si = 1;
  while (!sirve(si)) {
    if (si === ultimo) return null;
    no = si;
    si = Math.min(ultimo, si * 2);
  }
  while (si - no > 1) {
    const medio = Math.floor((no + si) / 2);
    if (sirve(medio)) si = medio;
    else no = medio;
  }
  return si;
}

/** Opciones con las que el objetivo cabe entero, sin que otro empeore. */
export function calcularOpciones(datos, id, hoy) {
  const objetivo = datos.objetivos.find((uno) => uno.id === id);
  const antes = repartir(datos, hoy);
  if (!objetivo || !antes.falta.get(id)) return [];

  /** La menor versión de una opción que resuelve el problema. */
  const buscar = (ultimo, crearOpcion) => {
    const paso = primerPaso(ultimo, (numero) => {
      const despues = repartir(aplicarOpcion(datos, crearOpcion(numero)), hoy);
      return !despues.falta.get(id) && !empeora(antes, despues, id);
    });
    return paso ? [crearOpcion(paso)] : [];
  };
  /** Quitar horas a un objetivo, sin bajar de lo que ya tiene hecho. */
  const quitar = (tipo, uno) => {
    const campo = campoDe(uno);
    const minimo = Math.max(BLOQUE, campo === "minutos" ? minutosHechos(datos, uno) : 0);
    return buscar(Math.floor((uno[campo] - minimo) / BLOQUE), (paso) => ({
      tipo,
      objetivoId: uno.id,
      titulo: uno.titulo,
      campo,
      antes: uno[campo],
      despues: uno[campo] - paso * BLOQUE,
    }));
  };

  const { maximoDiario } = datos.preferencias;
  const vencido = objetivo.fechaLimite < hoy;
  const desde = vencido ? sumarDias(hoy, -1) : objetivo.fechaLimite;
  // De los demás, se afloja el menos prioritario que resuelva el problema.
  const otros = datos.objetivos
    .filter((uno) => uno.id !== id && (uno.minutos || uno.minutosSemana) && uno.fechaLimite >= hoy)
    .sort(
      (uno, otro) =>
        ORDEN_PRIORIDAD[otro.prioridad] - ORDEN_PRIORIDAD[uno.prioridad] ||
        otro.fechaLimite.localeCompare(uno.fechaLimite),
    );
  let aflojar = [];
  for (const uno of otros) {
    aflojar = quitar("aflojar", uno);
    if (aflojar.length) break;
  }

  return [
    ...buscar(Math.floor((MAXIMO_DIARIO - maximoDiario) / BLOQUE), (paso) => ({
      tipo: "maximo",
      antes: maximoDiario,
      despues: maximoDiario + paso * BLOQUE,
    })),
    // Con horas por semana, otra fecha no da más sitio esta semana.
    ...(objetivo.minutos
      ? buscar(DIAS_DE_MAS, (paso) => ({
          tipo: "fecha",
          objetivoId: id,
          campo: "fechaLimite",
          antes: objetivo.fechaLimite,
          despues: sumarDias(desde, paso),
        }))
      : []),
    ...quitar("reducir", objetivo),
    ...aflojar,
  ];
}

/**
 * Horas máximas con las que cabrían las tareas atrasadas, o null si no basta con eso.
 * No cuenta las que son más largas que el día: esas tienen su propio aviso.
 */
export function maximoParaPendientes(datos, hoy) {
  const { maximoDiario } = datos.preferencias;
  const largas = new Set(datos.tareas.filter((tarea) => esDemasiadoLarga(datos, tarea)).map(({ id }) => id));
  const paso = primerPaso(Math.floor((MAXIMO_DIARIO - maximoDiario) / BLOQUE), (numero) => {
    const prueba = {
      ...datos,
      preferencias: { ...datos.preferencias, maximoDiario: maximoDiario + numero * BLOQUE },
      recolocacion: { cambios: [] },
    };
    let numeroId = 0;
    recolocar(prueba, hoy, () => `prueba-${(numeroId += 1)}`);
    return !prueba.tareas.some((tarea) => tarea.fecha < hoy && !tarea.hecha && !largas.has(tarea.id));
  });
  return paso && maximoDiario + paso * BLOQUE;
}
