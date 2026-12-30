// Las fechas se guardan como texto «2026-12-30», sin hora ni zona horaria.
// Así un día es siempre el mismo día, también con el cambio de hora.

const dosCifras = (numero) => String(numero).padStart(2, "0");

/** Date → «2026-12-30», según la zona horaria del dispositivo. */
export function aClave(fecha) {
  return `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;
}

/** Date → «09:05», según la hora del dispositivo. */
export const aHora = (fecha) => `${dosCifras(fecha.getHours())}:${dosCifras(fecha.getMinutes())}`;

export const esHora = (valor) => typeof valor === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(valor);

/** «2026-12-30» → Date a medianoche de ese día. */
export function deClave(clave) {
  const [anio, mes, dia] = clave.split("-").map(Number);
  return new Date(anio, mes - 1, dia);
}

export function esClave(valor) {
  return typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor) && aClave(deClave(valor)) === valor;
}

export function sumarDias(clave, dias) {
  const [anio, mes, dia] = clave.split("-").map(Number);
  return aClave(new Date(anio, mes - 1, dia + dias));
}

/** Día de la semana: 1 es lunes y 7, domingo. */
export function diaSemana(clave) {
  return deClave(clave).getDay() || 7;
}

/** Lunes y domingo de la semana de ese día. */
export function limitesSemana(clave) {
  const lunes = sumarDias(clave, 1 - diaSemana(clave));
  return { lunes, domingo: sumarDias(lunes, 6) };
}
