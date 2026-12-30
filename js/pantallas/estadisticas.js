import { crear } from "../dom.js";
import { textoVasos } from "../modulos/agua.js";
import { deClave } from "../plan/fechas.js";
import { crearFila, crearVacio, crearVolver, crearBarra, montarPantalla, textoHoras } from "./comunes.js";
import { textoMarcados, textoPasos } from "./rutinas.js";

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
  if (!datos) return [crearVacio("Aún no hay datos", "Cuando lleves unos días, verás aquí lo que has hecho.")];

  const resultado = crear("div", { class: "dos-columnas" });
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
  const horas = tramos.map(({ fecha, hechos, minutos }) => ({ fecha, hechos, total: minutos }));
  const rutina = (id) => tramos.map((tramo) => ({ fecha: tramo.fecha, hechos: tramo[id].hechos, total: tramo[id].previstos }));
  const partes = [
    ...crearMedida(titulo, etiqueta, horas, { nombre: "Horas", texto: textoHoras }),
    ...crearMedida(titulo, etiqueta, rutina("agua"), { nombre: "Vasos de agua", texto: textoVasos }),
    ...crearMedida(titulo, etiqueta, rutina("suplementos"), { nombre: "Suplementos", texto: textoMarcados }),
    ...crearMedida(titulo, etiqueta, rutina("skincare"), { nombre: "Skincare", texto: textoPasos }),
  ];
  return partes.length ? partes : [crearVacio(titulo, "No había nada previsto.")];
}

/** Resumen y detalle de una medida: horas, vasos, suplementos o pasos. Lo hecho a medias cuenta su parte. */
function crearMedida(titulo, etiqueta, tramos, { nombre, texto }) {
  const total = tramos.reduce((suma, tramo) => suma + tramo.total, 0);
  const hechos = tramos.reduce((suma, tramo) => suma + tramo.hechos, 0);
  if (total === 0) return [];
  return [
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, nombre),
      crear("p", { class: "texto-suave" }, titulo),
      crear("p", { class: "texto-grande" }, texto(hechos, total)),
      crearBarra(`${nombre}, en total`, hechos, total),
      crear("p", { class: "texto-suave" }, `Has hecho el ${Math.round((hechos / total) * 100)} % de lo previsto.`),
    ),
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, `${nombre}, en detalle`),
      crear(
        "ul",
        { class: "lista" },
        ...tramos
          .filter((tramo) => tramo.total > 0)
          .map((tramo) =>
            crearFila({ titulo: etiqueta(deClave(tramo.fecha)), hechos: tramo.hechos, minutos: tramo.total, texto, unidad: nombre }),
          ),
      ),
    ),
  ];
}
