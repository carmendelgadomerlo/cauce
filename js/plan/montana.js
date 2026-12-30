// La montaña de Visión: cuánto se ha subido y dónde va cada bandera. Sin DOM: el dibujo
// está en js/pantallas/montana.js.
const GRUPOS_MAXIMOS = 5; // Más banderas se amontonarían en el móvil.

// `avance`: hasta dónde se vio subir. `metas`: cuántas había. `celebrada`: las metas de la última cima.
export const crearSubida = () => ({ avance: 0, metas: 0, celebrada: "" });
export const crearSubidas = () => ({ semestral: crearSubida(), anual: crearSubida() });

/** Primer día del semestre o del año de `hoy`. */
function inicioDe(periodo, hoy) {
  const [anio, mes] = hoy.split("-");
  return `${anio}-${periodo === "semestral" && Number(mes) > 6 ? "07" : "01"}-01`;
}

export const estaConseguido = ({ conseguido, minutos, hechos }) => Boolean(conseguido) || (minutos > 0 && hechos >= minutos);

/** De 0 a 1. Sin horas totales solo cuenta si está conseguido o no. */
export function avanceDe(objetivo) {
  if (estaConseguido(objetivo)) return 1;
  return objetivo.minutos ? objetivo.hechos / objetivo.minutos : 0;
}

/**
 * Montaña de un periodo. `objetivos` llevan ya sus minutos hechos. Los que terminaron en un periodo
 * anterior no cuentan. `posicion` va de 0 (abajo) a 1 (la cima).
 */
export function calcularMontana(objetivos, periodo, hoy) {
  const metas = objetivos
    .filter((objetivo) => objetivo.periodo === periodo && objetivo.fechaLimite >= inicioDe(periodo, hoy))
    .sort((uno, otro) => uno.fechaLimite.localeCompare(otro.fechaLimite));
  const total = metas.length;
  if (total === 0) return { avance: 0, total, ids: "", banderas: [], siguiente: null };

  const grupos = Math.min(total, GRUPOS_MAXIMOS);
  const banderas = Array.from({ length: grupos }, (_, indice) => {
    const desde = Math.round((indice * total) / grupos);
    const hasta = Math.round(((indice + 1) * total) / grupos);
    const suyas = metas.slice(desde, hasta).map((meta) => ({ id: meta.id, titulo: meta.titulo, conseguida: estaConseguido(meta) }));
    return { posicion: (indice + 1) / grupos, metas: suyas, conseguida: suyas.every((meta) => meta.conseguida) };
  });
  return {
    avance: metas.reduce((suma, meta) => suma + avanceDe(meta), 0) / total,
    total,
    ids: metas.map(({ id }) => id).sort().join(" "),
    banderas,
    siguiente: metas.find((meta) => !estaConseguido(meta))?.titulo ?? null,
  };
}

/** Qué contar al volver a mirar la montaña, según lo que se vio la última vez. */
export function compararSubida({ avance, total, ids }, vista) {
  return {
    desde: vista.avance,
    esMasLarga: total > vista.metas && vista.metas > 0 && avance < vista.avance,
    celebrar: total > 0 && avance >= 1 && vista.celebrada !== ids,
  };
}

export const apuntarSubida = ({ avance, total, ids }, vista) => ({
  avance,
  metas: total,
  celebrada: total > 0 && avance >= 1 ? ids : vista.celebrada,
});
