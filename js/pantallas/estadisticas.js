import { crear } from "../dom.js";
import { deClave } from "../plan/fechas.js";
import { crearFila, crearVacio, crearVolver, crearBarra, montarPantalla, textoHoras } from "./comunes.js";

const formato = (opciones) => new Intl.DateTimeFormat("es-ES", opciones);
const dia = formato({ weekday: "long", day: "numeric" });
const diaMes = formato({ day: "numeric", month: "long" });
const mes = formato({ month: "long", year: "numeric" });

const PERIODOS = [
  { id: "semana", nombre: "Semana", titulo: "Últimos 7 días", etiqueta: (fecha) => dia.format(fecha) },
  { id: "mes", nombre: "Mes", titulo: "Últimas 4 semanas", etiqueta: (fecha) => `Semana del ${diaMes.format(fecha)}` },
  { id: "anio", nombre: "Año", titulo: "Últimos 12 meses", etiqueta: (fecha) => mes.format(fecha) },
];

export function mostrarEstadisticas(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Estadísticas",
    lineas: [crear("p", {}, "Cada semana es distinta. Esto es solo una foto."), crearVolver("#/mas", "Más")],
    clase: "pila",
    cargando: "Cargando tus estadísticas…",
    error: "No he podido cargar tus estadísticas",
    pedir: () => almacen.cargarEstadisticas(),
    pintar: crearEstadisticas,
  });
}

function crearEstadisticas(datos) {
  if (!datos) return [crearVacio("Aún no hay datos", "Cuando lleves unos días, verás aquí tus horas.")];

  const resultado = crear("div", { class: "columnas" });
  const elegir = (periodo) => resultado.replaceChildren(...crearPeriodo(periodo, datos[periodo.id]));

  const opciones = PERIODOS.map((periodo, indice) => {
    const control = crear("input", { class: "segmento__control", type: "radio", name: "periodo", value: periodo.id });
    control.checked = indice === 0;
    control.addEventListener("change", () => elegir(periodo));
    return crear("label", { class: "segmento" }, control, periodo.nombre);
  });

  elegir(PERIODOS[0]);
  return [
    crear("div", { class: "tarjeta segmentos", role: "radiogroup", "aria-label": "Periodo" }, ...opciones),
    resultado,
  ];
}

function crearPeriodo({ titulo, etiqueta }, tramos) {
  const minutos = tramos.reduce((suma, tramo) => suma + tramo.minutos, 0);
  const hechos = tramos.reduce((suma, tramo) => suma + tramo.hechos, 0);
  if (minutos === 0) return [crearVacio(titulo, "No había horas previstas.")];

  const porcentaje = Math.round((hechos / minutos) * 100);
  const conHoras = tramos.filter((tramo) => tramo.minutos > 0);
  return [
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, titulo),
      crear("p", { class: "texto-grande" }, textoHoras(hechos, minutos)),
      crearBarra("Horas hechas en total", hechos, minutos),
      crear("p", { class: "texto-suave" }, `Has hecho el ${porcentaje} % de lo previsto.`),
    ),
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, "Detalle"),
      crear(
        "ul",
        { class: "lista" },
        ...conHoras.map((tramo) => crearFila({ ...tramo, titulo: etiqueta(deClave(tramo.fecha)) })),
      ),
    ),
  ];
}
