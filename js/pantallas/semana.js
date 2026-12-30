// Vista de semana del Calendario: horas por objetivo y próximas citas.
import { crear } from "../dom.js";
import { crearProximasCitas } from "./calendario.js";
import { crearBarra, crearFila, crearVacio, textoHoras } from "./comunes.js";

export function crearSemana({ citas, ...horas }) {
  return [...crearHoras(horas), ...(citas.length ? [crearProximasCitas(citas)] : [])];
}

function crearHoras({ objetivos, sinObjetivo }) {
  const filas = objetivos.filter((objetivo) => objetivo.minutos > 0);
  if (sinObjetivo.minutos > 0) filas.push({ titulo: "Sin objetivo", ...sinObjetivo });

  if (filas.length === 0) {
    return [crearVacio("Tu semana está libre", "Cuando añadas tareas u objetivos con horas, los verás aquí.")];
  }

  const minutos = filas.reduce((suma, fila) => suma + fila.minutos, 0);
  const hechos = filas.reduce((suma, fila) => suma + fila.hechos, 0);
  return [
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, "Horas hechas"),
      crear("p", { class: "texto-grande" }, textoHoras(hechos, minutos)),
      crearBarra("Horas hechas esta semana", hechos, minutos),
    ),
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, "Por objetivo"),
      crear("ul", { class: "lista" }, ...filas.map(crearFila)),
    ),
  ];
}
