/** Convierte minutos en texto: 90 → «1 h 30 min». */
export function formatearDuracion(minutos) {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  if (resto === 0) return `${horas} h`;
  return `${horas} h ${resto} min`;
}

// Una actividad puede llevar minutos apuntados desde Inicio (`apuntado`): a medias o de más.
/** Minutos que ocupa: los previstos o, si se han hecho más, los hechos. */
export const minutosPrevistosDe = ({ minutos, apuntado = 0 }) => Math.max(minutos, apuntado);
/** Minutos hechos. Marcada, cuentan todos; si no, solo los apuntados. */
export const minutosHechosDe = (elemento) => (elemento.hecha ? minutosPrevistosDe(elemento) : (elemento.apuntado ?? 0));
/** Si tiene algo hecho. Lo empezado no lo cambia la app. */
export const estaEmpezada = ({ hecha, apuntado, leidas }) => Boolean(hecha || apuntado || leidas);

/** Suma los minutos previstos y los ya hechos de una lista de tareas. */
export function sumarMinutos(tareas) {
  let previstos = 0;
  let hechos = 0;
  for (const tarea of tareas) {
    previstos += minutosPrevistosDe(tarea);
    hechos += minutosHechosDe(tarea);
  }
  return { previstos, hechos };
}
