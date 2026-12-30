import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { formatearDuracion } from "../plan/duracion.js";
import { deClave } from "../plan/fechas.js";
import { crearBarra, crearFila, crearVacio, crearVolver, formatearFecha, montarPantalla, textoHoras } from "./comunes.js";
import { abrirEditor } from "./editor.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

const PERIODOS = [
  { id: "mensual", nombre: "Este mes", vacio: "Sin objetivos mensuales." },
  { id: "semestral", nombre: "Este semestre", vacio: "Sin objetivos semestrales." },
  { id: "anual", nombre: "Este año", vacio: "Sin objetivos anuales." },
];

const DIAS_A_LA_VISTA = 7;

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
    .map(crearFilaObjetivo);
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, nombre),
    filas.length ? crear("ul", { class: "lista" }, ...filas) : crear("p", { class: "texto-suave" }, vacio),
  );
}

const textoSemana = (hechos, minutos) => `Esta semana: ${textoHoras(hechos, minutos)}`;

function crearFilaObjetivo({ id, titulo, fechaLimite, hechos, minutos, semana, falta }) {
  const detalle = `Hasta el ${formatearFecha(fechaLimite)}`;
  // Sin horas totales, la barra sigue la semana.
  const medida = semana ? { ...semana, texto: textoSemana } : { hechos, minutos };
  const fila = crearFila({ id, titulo, detalle, ...medida });
  if (falta) fila.append(crear("p", { class: "texto-suave" }, `No caben ${formatearDuracion(falta)}. Abre su plan para verlo.`));
  return fila;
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

  const { titulo, periodo, fechaLimite, minutos, minutosSemana, semana, hechos, prioridad, proximas } = objetivo;
  const datos = [
    ["Fecha límite", formatearFecha(fechaLimite)],
    ...(minutos
      ? [
          ["Horas totales", formatearDuracion(minutos)],
          ["Faltan", formatearDuracion(Math.max(0, minutos - hechos))],
        ]
      : []),
    ...(semana
      ? [
          ["Horas por semana", formatearDuracion(minutosSemana)],
          ["Esta semana", textoHoras(semana.hechos, semana.minutos)],
        ]
      : []),
    ["Periodo", periodo],
    ["Prioridad", prioridad],
    ...(objetivo.proyecto ? [["Proyecto", objetivo.proyecto.nombre]] : []),
    ...(objetivo.exigente ? [["Requiere concentración", "Sí"]] : []),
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
    crearReparto(objetivo, crearOpciones(almacen, objetivo, recargar)),
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, "Próximas tareas"),
      tareas.length
        ? crear("ul", { class: "lista" }, ...tareas)
        : crear("p", { class: "texto-suave" }, "No hay tareas previstas."),
      crearBoton("Añadir tarea", () => editarTarea({ objetivoId: objetivo.id, exigente: objetivo.exigente })),
    ),
  ];
}

/** Cómo se reparten las horas que faltan: resumen y próximos días. */
function crearReparto(objetivo, opciones) {
  const { dias } = objetivo;
  const visibles = dias.slice(0, DIAS_A_LA_VISTA);
  const resto = dias.length - visibles.length;
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Reparto de horas"),
    ...explicarReparto(objetivo).map((texto) => crear("p", {}, texto)),
    opciones,
    visibles.length
      ? crear(
          "ul",
          { class: "lista" },
          ...visibles.map(({ fecha, minutos }) =>
            crear("li", { class: "reparto__dia" }, crear("span", {}, formatoDia.format(deClave(fecha))), crear("strong", {}, formatearDuracion(minutos))),
          ),
        )
      : "",
    resto ? crear("p", { class: "texto-suave" }, `Y ${resto} ${resto === 1 ? "día" : "días"} más.`) : "",
  );
}

function explicarReparto({ minutos, semana, hechos, dias, falta, vencido, proximas, parado, proyecto }) {
  if (!minutos && !semana) {
    return ["Este objetivo no tiene horas totales ni por semana. Ponlas en «Editar objetivo» y Cauce las repartirá."];
  }
  if (minutos && hechos >= minutos) return ["Ya has hecho todas las horas de este objetivo."];
  if (parado) {
    return proyecto.estado === "terminado"
      ? ["Su proyecto está terminado, así que no reparto más horas."]
      : ["Su proyecto está en pausa, así que no reparto sus horas. Volveré a hacerlo cuando lo pongas en marcha."];
  }
  if (vencido) return ["Su fecha límite ya ha pasado."];
  if (falta) {
    const plazo = semana ? "esta semana" : "antes de la fecha límite";
    return [
      `No caben ${formatearDuracion(falta)} ${plazo} con tus horas máximas al día.`,
    ];
  }
  if (dias.length === 0) return [proximas.length ? "Tus tareas ya cubren las horas que faltan." : "No queda nada por repartir."];
  if (semana) return ["Tus horas de cada semana caben. Si un día no puedes, se reparten en los que quedan de esa semana."];
  return [`Llegas a tiempo: con este reparto terminas el ${formatearFecha(dias.at(-1).fecha)}.`];
}

/** Opciones, con sus números, para que un objetivo quepa. Solo cambia algo al elegir una. */
function crearOpciones(almacen, { id, opciones, minutos, semana, falta }, recargar) {
  if (!falta || (!minutos && !semana)) return "";
  if (opciones.length === 0) {
    return crear("p", {}, "No basta con un solo cambio. Prueba a combinar varios desde «Editar objetivo» y Ajustes.");
  }
  return crear(
    "div",
    { class: "opciones" },
    crear("h3", {}, "Qué puedes hacer"),
    crear(
      "ul",
      { class: "lista" },
      ...opciones.map((opcion) => {
        const { accion, detalle } = explicarOpcion(opcion);
        const elegir = async () => {
          if (!(await intentar(() => almacen.elegirOpcion(id, opcion)))) return;
          mostrarMensaje("Hecho. He vuelto a repartir las horas.");
          recargar();
        };
        return crear("li", { class: "opciones__opcion" }, crearBoton(accion, elegir, "boton boton--secundario"), crear("p", { class: "texto-suave" }, detalle));
      }),
    ),
    crear("p", { class: "texto-suave" }, "Cauce no cambia nada hasta que eliges."),
  );
}

function explicarOpcion({ tipo, titulo, campo, antes, despues }) {
  if (tipo === "fecha") {
    return { accion: `Mover la fecha al ${formatearFecha(despues)}`, detalle: `Ahora es el ${formatearFecha(antes)}.` };
  }
  const cambio = `De ${formatearDuracion(antes)} a ${formatearDuracion(despues)}`;
  const diferencia = formatearDuracion(Math.abs(despues - antes));
  if (tipo === "maximo") {
    return { accion: `Añadir ${diferencia} al día`, detalle: `${cambio} como máximo, todos los días.` };
  }
  return {
    accion: `Quitar ${diferencia} a ${tipo === "aflojar" ? `«${titulo}»` : "este objetivo"}`,
    detalle: `${cambio}${campo === "minutosSemana" ? " cada semana" : " en total"}.`,
  };
}
