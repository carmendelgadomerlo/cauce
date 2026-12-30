import { crear, crearIcono } from "../dom.js";
import { formatearDuracion, sumarMinutos } from "../plan/duracion.js";
import { actualizarBarra, crearBarra, crearVacio, montarPantalla, textoHoras } from "./comunes.js";

const NIVELES_ENERGIA = ["Muy baja", "Baja", "Media", "Alta", "Muy alta"];

const formatoFecha = new Intl.DateTimeFormat("es-ES", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
const formatoDiaSemana = new Intl.DateTimeFormat("es-ES", { weekday: "long" });

export function mostrarHoy(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Hoy",
    lineas: [
      crear("p", { class: "cabecera__dato" }, formatoFecha.format(new Date())),
      crear("p", {}, "Este es tu día, a tu ritmo."),
    ],
    clase: "hoy",
    cargando: "Cargando tu día…",
    error: "No he podido cargar tu día",
    pedir: () => almacen.cargarDia(),
    pintar: crearDia,
  });
}

function crearDia(dia, titulo) {
  const partes = [];
  if (dia.aviso) partes.push(crearAviso(dia, titulo));
  partes.push(crearEnergia(dia));

  if (dia.tareas.length === 0) {
    partes.push(crearVacio("Tu día está libre", "Cuando añadas tareas, aparecerán aquí."));
    return partes;
  }

  const horas = crearHoras(dia.tareas);
  partes.push(horas.tarjeta, crearTareas(dia.tareas, horas.actualizar));
  return partes;
}

function crearAviso(datos, titulo) {
  const { aviso } = datos;
  const duracion = formatearDuracion(aviso.minutos);
  const dia = formatoDiaSemana.format(aviso.fecha);
  const boton = crear("button", { class: "boton", type: "button" }, "Deshacer");
  const elemento = crear(
    "div",
    { class: "aviso ancho-completo" },
    crearIcono("M4 12h15M13 6l6 6-6 6", "aviso__icono"),
    crear("p", { class: "aviso__texto" }, `He movido ${duracion} de ${aviso.asunto} al ${dia}.`),
    boton,
  );
  // De momento solo cierra el aviso. La recolocación real llega en el paso 13.
  boton.addEventListener("click", () => {
    datos.aviso = null;
    elemento.remove();
    titulo.focus();
  });
  return elemento;
}

function crearEnergia(dia) {
  const resumen = crear("p", { class: "texto-suave", "aria-live": "polite" });
  const actualizar = () => {
    resumen.textContent = dia.energia
      ? `Hoy: ${dia.energia}, ${NIVELES_ENERGIA[dia.energia - 1].toLowerCase()}.`
      : "Puedes marcarla o dejarla sin marcar.";
  };

  const opciones = NIVELES_ENERGIA.map((nombre, indice) => {
    const nivel = indice + 1;
    const control = crear("input", {
      class: "energia__control",
      type: "radio",
      name: "energia",
      value: nivel,
    });
    control.checked = dia.energia === nivel;
    control.addEventListener("change", () => {
      dia.energia = nivel;
      actualizar();
    });
    return crear(
      "label",
      { class: "energia__opcion" },
      control,
      crear("span", { class: "energia__numero" }, String(nivel)),
      " ",
      crear("span", { class: "energia__nombre" }, nombre),
    );
  });

  actualizar();
  return crear(
    "section",
    { class: "tarjeta hoy__energia", "aria-labelledby": "titulo-energia" },
    crear("h2", { id: "titulo-energia" }, "¿Cómo estás de energía?"),
    crear("div", { class: "energia", role: "radiogroup", "aria-labelledby": "titulo-energia" }, ...opciones),
    resumen,
  );
}

function crearHoras(tareas) {
  const texto = crear("p", { class: "texto-grande", "aria-live": "polite" });
  const barra = crearBarra("Horas hechas hoy", 0, 0);

  const actualizar = () => {
    const { previstos, hechos } = sumarMinutos(tareas);
    texto.textContent = textoHoras(hechos, previstos);
    actualizarBarra(barra, hechos, previstos);
  };

  actualizar();
  const tarjeta = crear(
    "section",
    { class: "tarjeta hoy__horas", "aria-labelledby": "titulo-horas" },
    crear("h2", { id: "titulo-horas" }, "Horas hechas"),
    texto,
    barra,
  );
  return { tarjeta, actualizar };
}

function crearTareas(tareas, alCambiar) {
  const grupos = [
    ["Movibles", tareas.filter((tarea) => tarea.tipo === "movible")],
    ["De rutina", tareas.filter((tarea) => tarea.tipo === "rutina")],
  ];
  const tarjeta = crear(
    "section",
    { class: "tarjeta hoy__tareas", "aria-labelledby": "titulo-tareas" },
    crear("h2", { id: "titulo-tareas" }, "Tareas"),
  );
  for (const [nombre, lista] of grupos) {
    if (lista.length === 0) continue;
    tarjeta.append(
      crear("h3", {}, nombre),
      crear("ul", { class: "lista" }, ...lista.map((tarea) => crearTarea(tarea, alCambiar))),
    );
  }
  return tarjeta;
}

function crearTarea(tarea, alCambiar) {
  const casilla = crear("input", { class: "tarea__casilla", type: "checkbox" });
  casilla.checked = tarea.hecha;
  casilla.addEventListener("change", () => {
    tarea.hecha = casilla.checked;
    alCambiar();
  });

  const duracion = tarea.minutos ? formatearDuracion(tarea.minutos) : "A lo largo del día";
  const detalle = crear(
    "span",
    { class: "tarea__detalle" },
    `${duracion} `,
    crear("span", { class: "tarea__estado", "aria-hidden": "true" }, "✓ Hecho"),
  );
  return crear(
    "li",
    {},
    crear(
      "label",
      { class: "tarea" },
      casilla,
      crear("span", { class: "tarea__texto" }, `${tarea.titulo} `, detalle),
    ),
  );
}
