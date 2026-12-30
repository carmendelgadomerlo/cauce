// «Tus días»: cómo ha ido cada día, según la persona. No se calcula ni se puntúa nada.
import { diaSemana, sumarDias } from "./fechas.js";

export const ANIMOS = [
  { id: "genial", nombre: "Genial" },
  { id: "bien", nombre: "Bien" },
  { id: "regular", nombre: "Regular" },
];
export const DIAS_EDITABLES = 7; // Hacia atrás, además de hoy.
const HORA_PREGUNTA = 18;

export const esAnimo = (valor) => ANIMOS.some(({ id }) => id === valor);

/** Se pregunta desde las 18:00, cuando el día ya está hecho. */
export const tocaPreguntar = (fecha) => fecha.getHours() >= HORA_PREGUNTA;

export const esEditable = (clave, hoy) => clave <= hoy && clave >= sumarDias(hoy, -DIAS_EDITABLES);

/** Semanas de lunes a domingo entre dos días. Los días de fuera son null. */
export function semanasEntre(desde, hasta) {
  const semanas = [];
  for (let lunes = sumarDias(desde, 1 - diaSemana(desde)); lunes <= hasta; lunes = sumarDias(lunes, 7)) {
    semanas.push(
      Array.from({ length: 7 }, (_, indice) => {
        const dia = sumarDias(lunes, indice);
        return dia >= desde && dia <= hasta ? dia : null;
      }),
    );
  }
  return semanas;
}

/** Los últimos seis meses: 26 semanas, con la actual al final. */
export const ultimoMedioAnio = (hoy) => semanasEntre(sumarDias(hoy, 1 - diaSemana(hoy) - 25 * 7), hoy);
