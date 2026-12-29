/** Devuelve el lunes y el domingo de la semana de `fecha`. */
export function limitesSemana(fecha) {
  const diasDesdeLunes = (fecha.getDay() + 6) % 7;
  const lunes = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() - diasDesdeLunes);
  const domingo = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6);
  return { lunes, domingo };
}
