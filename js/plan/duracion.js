/** Convierte minutos en texto: 90 → «1 h 30 min». */
export function formatearDuracion(minutos) {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  if (resto === 0) return `${horas} h`;
  return `${horas} h ${resto} min`;
}

/** Suma los minutos previstos y los ya hechos de una lista de tareas. */
export function sumarMinutos(tareas) {
  let previstos = 0;
  let hechos = 0;
  for (const tarea of tareas) {
    previstos += tarea.minutos;
    if (tarea.hecha) hechos += tarea.minutos;
  }
  return { previstos, hechos };
}
