// «Tus días»: el color de cada día. Sale solo de lo hecho (js/plan/resultados.js) y la persona lo puede
// cambiar a mano. `datos.animo` guarda solo lo elegido a mano, con los identificadores de siempre.
import { diaSemana, sumarDias } from "./fechas.js";

export const ANIMOS = [
  { id: "genial", nombre: "Casi todo" },
  { id: "bien", nombre: "Buena parte" },
  { id: "regular", nombre: "Algo" },
];
const DIAS_EDITABLES = 7; // Hacia atrás, además de hoy.

export const esAnimo = (valor) => ANIMOS.some(({ id }) => id === valor);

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
