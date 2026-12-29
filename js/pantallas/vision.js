import { crear } from "../dom.js";
import { formatearDuracion } from "../plan/duracion.js";
import { crearBarra, crearFilaObjetivo, crearVacio, montarPantalla, textoHoras } from "./comunes.js";

const PERIODOS = [
  { id: "mensual", nombre: "Este mes", vacio: "Sin objetivos mensuales." },
  { id: "semestral", nombre: "Este semestre", vacio: "Sin objetivos semestrales." },
  { id: "anual", nombre: "Este año", vacio: "Sin objetivos anuales." },
];

const formatoFecha = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric" });
const formatoDia = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" });

export function mostrarVision(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Visión",
    lineas: [crear("p", {}, "Lo que quieres conseguir, con calma.")],
    clase: "columnas",
    cargando: "Cargando tus objetivos…",
    error: "No he podido cargar tus objetivos",
    pedir: () => almacen.cargarObjetivos(),
    pintar: crearVision,
  });
}

function crearVision(objetivos) {
  const dibujo = crear(
    "figure",
    { class: "tarjeta ancho-completo dibujo" },
    crear("div", { class: "dibujo__hueco" }),
    crear("figcaption", { class: "texto-suave" }, "Aquí irá tu dibujo."),
  );
  if (objetivos.length === 0) {
    return [dibujo, crearVacio("Aún no tienes objetivos", "Cuando añadas uno, aparecerá aquí.")];
  }
  return [dibujo, ...PERIODOS.map((periodo) => crearPeriodo(periodo, objetivos))];
}

function crearPeriodo({ id, nombre, vacio }, objetivos) {
  const filas = objetivos
    .filter((objetivo) => objetivo.periodo === id)
    .map((objetivo) =>
      crearFilaObjetivo({ ...objetivo, detalle: `Hasta el ${formatoFecha.format(objetivo.fechaLimite)}` }),
    );
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, nombre),
    filas.length ? crear("ul", { class: "lista" }, ...filas) : crear("p", { class: "texto-suave" }, vacio),
  );
}

/** Plan de un objetivo: sus datos y las próximas tareas. */
export function mostrarObjetivo(contenedor, almacen, id) {
  return montarPantalla(contenedor, {
    titulo: "Plan del objetivo",
    lineas: [crear("p", {}, crear("a", { class: "enlace-volver", href: "#/vision" }, "← Volver a Visión"))],
    clase: "columnas",
    cargando: "Cargando el plan…",
    error: "No he podido cargar el plan",
    pedir: () => almacen.cargarObjetivo(id),
    pintar: crearObjetivo,
  });
}

function crearObjetivo(objetivo) {
  if (!objetivo) return [crearVacio("No encuentro este objetivo", "Puede que ya no exista.")];

  const { titulo, periodo, fechaLimite, minutos, hechos, prioridad, proximas } = objetivo;
  const datos = [
    ["Fecha límite", formatoFecha.format(fechaLimite)],
    ["Horas totales", formatearDuracion(minutos)],
    ["Faltan", formatearDuracion(Math.max(0, minutos - hechos))],
    ["Periodo", periodo],
    ["Prioridad", prioridad],
  ];
  const tareas = proximas.map((tarea) =>
    crear(
      "li",
      { class: "proxima" },
      crear("p", {}, tarea.titulo),
      crear("p", { class: "texto-suave" }, `${formatoDia.format(tarea.fecha)} · ${formatearDuracion(tarea.minutos)}`),
    ),
  );

  return [
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, titulo),
      crear("p", { class: "texto-grande" }, textoHoras(hechos, minutos)),
      crearBarra("Horas hechas", hechos, minutos),
      crear(
        "dl",
        { class: "datos" },
        ...datos.map(([nombre, valor]) => crear("div", {}, crear("dt", {}, nombre), crear("dd", {}, valor))),
      ),
    ),
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, "Próximas tareas"),
      tareas.length
        ? crear("ul", { class: "lista" }, ...tareas)
        : crear("p", { class: "texto-suave" }, "No hay tareas previstas."),
    ),
  ];
}
