import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { formatearDuracion } from "../plan/duracion.js";
import { deClave } from "../plan/fechas.js";
import { crearBarra, crearFila, crearVacio, crearVolver, formatearFecha, montarPantalla, textoHoras } from "./comunes.js";
import { abrirEditor } from "./editor.js";

const PERIODOS = [
  { id: "mensual", nombre: "Este mes", vacio: "Sin objetivos mensuales." },
  { id: "semestral", nombre: "Este semestre", vacio: "Sin objetivos semestrales." },
  { id: "anual", nombre: "Este año", vacio: "Sin objetivos anuales." },
];

const formatoDia = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" });

export function mostrarVision(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Visión",
    lineas: [crear("p", {}, "Lo que quieres conseguir, con calma.")],
    clase: "columnas",
    cargando: "Cargando tus objetivos…",
    error: "No he podido cargar tus objetivos",
    pedir: () => almacen.cargarObjetivos(),
    pintar: (objetivos, { recargar }) => crearVision(almacen, objetivos, recargar),
  });
}

function crearVision(almacen, objetivos, recargar) {
  const anadir = crearBoton("Añadir objetivo", async () => {
    if (await abrirEditor(almacen, "objetivos")) recargar();
  });
  const dibujo = crear(
    "figure",
    { class: "tarjeta ancho-completo dibujo" },
    crear("div", { class: "dibujo__hueco" }),
    crear("figcaption", { class: "texto-suave" }, "Aquí irá tu dibujo."),
  );
  if (objetivos.length === 0) {
    const vacio = crearVacio("Aún no tienes objetivos", "Cuando añadas uno, aparecerá aquí.");
    vacio.append(anadir);
    return [dibujo, vacio];
  }
  return [
    dibujo,
    ...PERIODOS.map((periodo) => crearPeriodo(periodo, objetivos)),
    crear("div", { class: "tarjeta ancho-completo" }, anadir),
  ];
}

function crearPeriodo({ id, nombre, vacio }, objetivos) {
  const filas = objetivos
    .filter((objetivo) => objetivo.periodo === id)
    .map((objetivo) =>
      crearFila({ ...objetivo, detalle: `Hasta el ${formatearFecha(objetivo.fechaLimite)}` }),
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
    lineas: [crearVolver("#/vision", "Visión")],
    clase: "columnas",
    cargando: "Cargando el plan…",
    error: "No he podido cargar el plan",
    pedir: () => almacen.cargarObjetivo(id),
    pintar: (objetivo, { recargar }) => crearObjetivo(almacen, objetivo, recargar),
  });
}

function crearObjetivo(almacen, objetivo, recargar) {
  if (!objetivo) return [crearVacio("No encuentro este objetivo", "Puede que ya no exista.")];

  const editarObjetivo = async () => {
    const resultado = await abrirEditor(almacen, "objetivos", objetivo);
    if (resultado === "borrado") location.hash = "#/vision";
    else if (resultado) recargar();
  };
  const editarTarea = async (tarea) => {
    if (await abrirEditor(almacen, "tareas", tarea)) recargar();
  };

  const { titulo, periodo, fechaLimite, minutos, hechos, prioridad, proximas } = objetivo;
  const datos = [
    ["Fecha límite", formatearFecha(fechaLimite)],
    ...(minutos
      ? [
          ["Horas totales", formatearDuracion(minutos)],
          ["Faltan", formatearDuracion(Math.max(0, minutos - hechos))],
        ]
      : []),
    ["Periodo", periodo],
    ["Prioridad", prioridad],
  ];
  const tareas = proximas.map((tarea) =>
    crear(
      "li",
      { class: "elemento" },
      crear(
        "div",
        { class: "elemento__texto" },
        crear("p", {}, tarea.titulo),
        crear("p", { class: "texto-suave" }, `${formatoDia.format(deClave(tarea.fecha))} · ${formatearDuracion(tarea.minutos)}`),
      ),
      crearBotonIcono("editar", `Editar «${tarea.titulo}»`, () => editarTarea(tarea)),
    ),
  );

  return [
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, titulo),
      crear("p", { class: "texto-grande" }, textoHoras(hechos, minutos)),
      minutos ? crearBarra("Horas hechas", hechos, minutos) : "",
      crear(
        "dl",
        { class: "datos" },
        ...datos.map(([nombre, valor]) => crear("div", {}, crear("dt", {}, nombre), crear("dd", {}, valor))),
      ),
      crearBoton("Editar objetivo", editarObjetivo, "boton boton--secundario"),
    ),
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, "Próximas tareas"),
      tareas.length
        ? crear("ul", { class: "lista" }, ...tareas)
        : crear("p", { class: "texto-suave" }, "No hay tareas previstas."),
      crearBoton("Añadir tarea", () => editarTarea({ objetivoId: objetivo.id })),
    ),
  ];
}
