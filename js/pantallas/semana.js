import { crear } from "../dom.js";
import { aClave, deClave, limitesSemana } from "../plan/fechas.js";
import { crearTarjetaCitas } from "./calendario.js";
import { crearBarra, crearFila, crearVacio, montarPantalla, textoHoras } from "./comunes.js";

const formatoDia = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long" });

export function mostrarSemana(contenedor, almacen) {
  const { lunes, domingo } = limitesSemana(aClave(new Date()));
  const fechas = `Del ${formatoDia.format(deClave(lunes))} al ${formatoDia.format(deClave(domingo))}`;

  return montarPantalla(contenedor, {
    titulo: "Semana",
    lineas: [crear("p", { class: "cabecera__dato" }, fechas)],
    clase: "columnas",
    cargando: "Cargando tu semana…",
    error: "No he podido cargar tu semana",
    pedir: () => almacen.cargarSemana(),
    pintar: crearSemana,
  });
}

function crearSemana({ citas, ...horas }) {
  const proximas = citas.length ? [crearTarjetaCitas("Próximas citas", citas, { conDia: true })] : [];
  return [...crearHoras(horas), ...proximas];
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
