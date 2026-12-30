// Cálculos del calendario. Las citas son lo único con hora de reloj, y la app no las mueve.
import { diaSemana, sumarDias } from "./fechas.js";

/** Primer día del mes que está a `meses` de distancia del de `clave`. */
export function cambiarMes(clave, meses) {
  const [anio, mes] = clave.split("-").map(Number);
  const total = anio * 12 + mes - 1 + meses;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}-01`;
}

/** Semanas del mes de `clave`, de lunes a domingo. Los huecos de otros meses son null. */
export function crearSemanas(clave) {
  const primero = cambiarMes(clave, 0);
  const siguiente = cambiarMes(clave, 1);
  const semanas = [];
  for (let lunes = sumarDias(primero, 1 - diaSemana(primero)); lunes < siguiente; lunes = sumarDias(lunes, 7)) {
    semanas.push(
      Array.from({ length: 7 }, (_, indice) => {
        const dia = sumarDias(lunes, indice);
        return dia >= primero && dia < siguiente ? dia : null;
      }),
    );
  }
  return semanas;
}

/** Por día y, dentro del día, primero las que no tienen hora. */
export const ordenarCitas = (citas) =>
  [...citas].sort((una, otra) => `${una.fecha} ${una.hora ?? ""}`.localeCompare(`${otra.fecha} ${otra.hora ?? ""}`));

/** Las próximas citas desde `hoy`, incluidas las de hoy. */
export const proximasCitas = (citas, hoy, cuantas) =>
  ordenarCitas(citas.filter((cita) => cita.fecha >= hoy)).slice(0, cuantas);

const HUECO_MINIMO = 60; // Minutos. Las citas no dicen cuánto duran, así que no se cuentan huecos cortos.
const enMinutos = (hora) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));

/** Citas de un día como agenda. `libreHasta`: hora de la siguiente cita, si hay un hueco entre las dos. */
export function crearAgenda(citas) {
  const conHora = ordenarCitas(citas.filter((cita) => cita.hora));
  return {
    todoElDia: citas.filter((cita) => !cita.hora),
    conHora: conHora.map((cita, indice) => {
      const siguiente = conHora[indice + 1]?.hora;
      return { cita, libreHasta: siguiente && enMinutos(siguiente) - enMinutos(cita.hora) > HUECO_MINIMO ? siguiente : null };
    }),
  };
}
