import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { formatearDuracion } from "../plan/duracion.js";
import { deClave } from "../plan/fechas.js";
import { estaConseguido } from "../plan/montana.js";
import { crearApagado, crearBarra, crearFila, crearVacio, crearVolver, formatearFecha, montarPantalla, textoHoras } from "./comunes.js";
import { abrirEditor, abrirVentana, crearControl } from "./editor.js";
import { intentar, mostrarMensaje } from "./mensajes.js";
import { crearMontana } from "./montana.js";
import { crearMiTablero } from "./tablero.js";

const PERIODOS = [
  { id: "mensual", nombre: "Este mes", vacio: "Sin objetivos mensuales." },
  { id: "semestral", montana: "Semestre", nombre: "Este semestre", vacio: "Sin objetivos semestrales." },
  { id: "anual", montana: "Año", nombre: "Este año", vacio: "Sin objetivos anuales." },
];

const DIAS_A_LA_VISTA = 7;

const formatoDia = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" });

const PESTANAS = [
  { id: "tablero", nombre: "Mi tablero" },
  { id: "montana", nombre: "Mi montaña" },
];

/** `id`: la pestaña, «tablero» o «montana». */
export function mostrarVision(contenedor, almacen, id = PESTANAS[0].id) {
  const esTablero = id === "tablero";
  // Se mantiene al recargar después de guardar. `anterior`: el tablero de otro periodo que se mira.
  const vista = { periodo: "anual", anterior: null };
  const pestanas = crear(
    "nav",
    { class: "pestanas", "aria-label": "Qué ver en Visión" },
    ...PESTANAS.map((una) => crear("a", { href: `#/vision/${una.id}`, ...(una.id === id ? { "aria-current": "page" } : {}) }, una.nombre)),
  );
  return montarPantalla(contenedor, {
    titulo: "Visión",
    lineas: [crear("p", {}, "Lo que quieres conseguir, con calma.")],
    clase: "columnas",
    cargando: "Cargando tu visión…",
    error: "No he podido cargar tu visión",
    pedir: async () => ({
      activo: (await almacen.cargarMenu()).has("vision"),
      ...(esTablero ? { tablero: await almacen.cargarTablero(vista.periodo, vista.anterior) } : { objetivos: await almacen.cargarObjetivos(), montanas: await almacen.cargarMontanas() }),
    }),
    pintar: ({ activo, ...datos }, { recargar }) => [
      activo ? "" : crearApagado(),
      crear("div", { class: "ancho-completo vision__barra" }, pestanas, crearSelectorPeriodo(vista, recargar)),
      ...(esTablero ? crearMiTablero(almacen, datos.tablero, vista, recargar) : crearMiMontana(almacen, datos, vista, recargar)),
    ],
  });
}

function crearSelectorPeriodo(vista, recargar) {
  const opciones = PERIODOS.filter(({ montana }) => montana).toReversed();
  return crear(
    "div",
    { class: "botones", role: "group", "aria-label": "Periodo" },
    ...opciones.map(({ id, montana }) => {
      const boton = crearBoton(montana, () => {
        Object.assign(vista, { periodo: id, anterior: null });
        recargar([`periodo-${id}`]);
      }, "opcion");
      boton.setAttribute("aria-pressed", String(id === vista.periodo));
      boton.dataset.foco = `periodo-${id}`;
      return boton;
    }),
  );
}

function crearMiMontana(almacen, { objetivos, montanas }, { periodo }, recargar) {
  const anadir = crearBoton("Añadir objetivo", async () => {
    if (await abrirEditor(almacen, "objetivos")) recargar(["anadir-objetivo"]);
  });
  anadir.dataset.foco = "anadir-objetivo";
  const irALista = () => document.querySelector(`#lista-${periodo}`)?.focus();
  const montana = crearMontana(montanas[periodo], periodo, irALista);
  // Si no se puede guardar que ya se ha visto, solo pasa que la próxima vez volverá a subir.
  almacen.verMontana(periodo).catch(() => {});
  return [
    crear("div", { class: "ancho-completo" }, montana),
    ...(objetivos.length
      ? PERIODOS.map((uno) => crearPeriodo(uno, objetivos, almacen, recargar))
      : [crearVacio("Aún no tienes objetivos", "Cuando añadas uno, aparecerá aquí.")]),
    crear("div", { class: "tarjeta ancho-completo" }, anadir),
  ];
}

/** Botón de un objetivo conseguido. Si lo está por sus horas, pregunta cuántas más hacen falta. */
function crearReanudar(almacen, { id, titulo, minutos, hechos }, recargar) {
  const porHoras = minutos > 0 && hechos >= minutos;
  const boton = crearBoton("Volver a ponerlo en marcha", async () => {
    let deshacer;
    if (porHoras) deshacer = await pedirMasHoras(almacen, id, titulo, hechos);
    else if (!(await intentar(async () => (deshacer = await almacen.reanudarObjetivo(id))))) return;
    if (!deshacer) return;
    const foco = [`conseguido-${id}`];
    recargar(foco);
    mostrarMensaje("Vuelve a estar en marcha.", async () => {
      await deshacer();
      recargar(foco);
    });
  }, "boton boton--secundario");
  boton.setAttribute("aria-label", `Volver a poner en marcha «${titulo}»`);
  boton.dataset.foco = `conseguido-${id}`;
  return boton;
}

/** Devuelve cómo deshacerlo, o null si se cancela. */
function pedirMasHoras(almacen, id, titulo, hechos) {
  return abrirVentana("Volver a ponerlo en marcha", (cerrar) => {
    const campo = crearControl({ id: "mas", etiqueta: "¿Cuántas horas más hacen falta?", tipo: "duracion", obligatorio: true, maximo: 9999 }, 0);
    const error = crear("p", { class: "formulario__error", role: "alert" });
    const formulario = crear(
      "form",
      { class: "pila" },
      crear("p", {}, `En «${titulo}» llevas ${formatearDuracion(hechos)}, que se conservan.`),
      campo.nodo,
      error,
      crear("div", { class: "botones" }, crear("button", { class: "boton", type: "submit" }, "Guardar"), crearBoton("Cancelar", () => cerrar(), "boton boton--secundario")),
    );
    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      try {
        cerrar(await almacen.reanudarObjetivo(id, campo.leer()));
      } catch (fallo) {
        error.textContent = `No he podido guardar. ${fallo.message}`;
      }
    });
    return formulario;
  });
}

function crearPeriodo({ id, nombre, vacio }, objetivos, almacen, recargar) {
  const filas = objetivos
    .filter((objetivo) => objetivo.periodo === id)
    .map((objetivo) => crearFilaObjetivo(almacen, objetivo, recargar));
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", { id: `lista-${id}`, tabindex: "-1" }, nombre),
    filas.length ? crear("ul", { class: "lista" }, ...filas) : crear("p", { class: "texto-suave" }, vacio),
  );
}

const textoSemana = (hechos, minutos) => `Esta semana: ${textoHoras(hechos, minutos)}`;

/** Un objetivo conseguido sin horas solo dice que lo está. */
const textoAvance = (conTick) => (hechos, minutos) => (conTick && !hechos && !minutos ? "" : textoHoras(hechos, minutos));

function crearFilaObjetivo(almacen, objetivo, recargar) {
  const { id, titulo, fechaLimite, hechos, minutos, semana, falta } = objetivo;
  const conTick = estaConseguido(objetivo);
  const detalle = `Hasta el ${formatearFecha(fechaLimite)}`;
  // Sin horas totales, la barra sigue la semana.
  const medida = semana ? { ...semana, texto: textoSemana } : { hechos, minutos, texto: textoAvance(conTick) };
  const fila = crearFila({ id, titulo, detalle, ...medida });
  if (conTick) fila.append(crear("p", { class: "marcado--hecho" }, "✓ Conseguido"), crearReanudar(almacen, objetivo, recargar));
  if (falta) fila.append(crear("p", { class: "texto-suave" }, `No caben ${formatearDuracion(falta)}. Abre su plan para verlo.`));
  return fila;
}

/** Plan de un objetivo: sus datos y las próximas tareas. */
export function mostrarObjetivo(contenedor, almacen, id) {
  return montarPantalla(contenedor, {
    titulo: "Plan del objetivo",
    lineas: [crearVolver("#/vision/montana", "Mi montaña")],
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
    if (resultado === "borrado") location.hash = "#/vision/montana";
    else if (resultado) recargar();
  };
  const foco = [`conseguido-${objetivo.id}`];
  const botonConseguir = crearBoton("Marcar como conseguido", async () => {
    if (!(await intentar(() => almacen.marcarObjetivo(objetivo.id, true)))) return;
    recargar(foco);
    mostrarMensaje("Conseguido. Su bandera ya tiene tick.", async () => {
      await almacen.marcarObjetivo(objetivo.id, false);
      recargar(foco);
    });
  }, "boton boton--secundario");
  botonConseguir.dataset.foco = foco[0];
  const conTick = estaConseguido(objetivo);
  const avance = textoAvance(conTick)(objetivo.hechos, objetivo.minutos);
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
        crear("p", { class: "texto-suave" }, `${formatoDia.format(deClave(tarea.fecha))} · ${tarea.minutos ? formatearDuracion(tarea.minutos) : "Sin tiempo"}`),
      ),
      crearBotonIcono("editar", `Editar «${tarea.titulo}»`, () => editarTarea(tarea)),
    ),
  );

  return [
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, titulo),
      conTick ? crear("p", { class: "marcado--hecho" }, "✓ Conseguido") : "",
      avance ? crear("p", { class: "texto-grande" }, avance) : "",
      minutos ? crearBarra("Horas hechas", hechos, minutos) : "",
      crear(
        "dl",
        { class: "datos" },
        ...datos.map(([nombre, valor]) => crear("div", {}, crear("dt", {}, nombre), crear("dd", {}, valor))),
      ),
      crear(
        "div",
        { class: "botones" },
        conTick ? crearReanudar(almacen, objetivo, recargar) : botonConseguir,
        crearBoton("Editar objetivo", editarObjetivo, "boton boton--secundario"),
      ),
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

function explicarReparto({ minutos, semana, hechos, dias, falta, vencido, proximas, parado, proyecto, conseguido }) {
  if (conseguido) return ["Ya lo has conseguido, así que no reparto más horas."];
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
