import { crear } from "../dom.js";
import { limitesSemana } from "../plan/semana.js";
import { crearBarra, crearFilaObjetivo, crearVacio, montarPantalla, textoHoras } from "./comunes.js";

const formatoDia = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long" });

export function mostrarSemana(contenedor, almacen) {
  const { lunes, domingo } = limitesSemana(new Date());
  const fechas = `Del ${formatoDia.format(lunes)} al ${formatoDia.format(domingo)}`;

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

function crearSemana({ objetivos, sinObjetivo }) {
  const filas = objetivos.filter((objetivo) => objetivo.minutos > 0);
  if (sinObjetivo.minutos > 0) filas.push({ titulo: "Sin objetivo", ...sinObjetivo });

  if (filas.length === 0) {
    return [crearVacio("Tu semana está libre", "Cuando añadas tareas u objetivos, verás aquí sus horas.")];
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
      crear("ul", { class: "lista" }, ...filas.map(crearFilaObjetivo)),
    ),
  ];
}
