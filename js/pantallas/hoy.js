import { crear, crearIcono } from "../dom.js";
import { formatearDuracion, sumarMinutos } from "../plan/duracion.js";

const NIVELES_ENERGIA = ["Muy baja", "Baja", "Media", "Alta", "Muy alta"];

const formatoFecha = new Intl.DateTimeFormat("es-ES", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
const formatoDiaSemana = new Intl.DateTimeFormat("es-ES", { weekday: "long" });

/** Pinta la pantalla Hoy dentro de `contenedor` con los datos de `almacen`. */
export async function mostrarHoy(contenedor, almacen) {
  const titulo = crear("h1", { tabindex: "-1" }, "Hoy");
  const contenido = crear("div", { class: "hoy__contenido" });
  contenedor.replaceChildren(crearCabecera(titulo), contenido);

  async function cargar() {
    contenido.replaceChildren(crearCargando());
    try {
      const dia = await almacen.cargarDia();
      contenido.replaceChildren(...crearDia(dia, titulo));
    } catch {
      contenido.replaceChildren(
        crearError(() => {
          // El botón desaparece: el foco pasa al título para no perderse.
          titulo.focus();
          cargar();
        }),
      );
    }
  }

  await cargar();
}

function crearCabecera(titulo) {
  return crear(
    "header",
    { class: "tarjeta hoy__cabecera" },
    crear("img", { src: "assets/logo/cauce-logo.svg", alt: "Cauce", width: "140", height: "39" }),
    titulo,
    crear("p", { class: "hoy__fecha" }, formatoFecha.format(new Date())),
    crear("p", {}, "Este es tu día, a tu ritmo."),
  );
}

function crearCargando() {
  return crear(
    "div",
    { class: "tarjeta hoy__ancho", role: "status" },
    crear("p", {}, "Cargando tu día…"),
  );
}

function crearError(alReintentar) {
  const boton = crear("button", { class: "boton", type: "button" }, "Reintentar");
  boton.addEventListener("click", alReintentar);
  return crear(
    "div",
    { class: "tarjeta hoy__ancho", role: "alert" },
    crear("h2", {}, "No he podido cargar tu día"),
    crear("p", {}, "Comprueba la conexión y vuelve a intentarlo."),
    boton,
  );
}

function crearDia(dia, titulo) {
  const partes = [];
  if (dia.aviso) partes.push(crearAviso(dia.aviso, titulo));
  partes.push(crearEnergia(dia));

  if (dia.tareas.length === 0) {
    partes.push(crearVacio());
    return partes;
  }

  const horas = crearHoras(dia.tareas);
  partes.push(horas.tarjeta, crearTareas(dia.tareas, horas.actualizar));
  return partes;
}

function crearAviso(aviso, titulo) {
  const duracion = formatearDuracion(aviso.minutos);
  const dia = formatoDiaSemana.format(aviso.fecha);
  const boton = crear("button", { class: "boton", type: "button" }, "Deshacer");
  const elemento = crear(
    "div",
    { class: "aviso hoy__ancho" },
    crearIcono("M4 12h15M13 6l6 6-6 6", "aviso__icono"),
    crear("p", { class: "aviso__texto" }, `He movido ${duracion} de ${aviso.asunto} al ${dia}.`),
    boton,
  );
  // De momento solo cierra el aviso. La recolocación real llega en el paso 8.
  boton.addEventListener("click", () => {
    elemento.remove();
    titulo.focus();
  });
  return elemento;
}

function crearEnergia(dia) {
  const resumen = crear("p", { class: "energia__resumen", "aria-live": "polite" });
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
  const texto = crear("p", { class: "horas__texto", "aria-live": "polite" });
  const barra = crear("progress", { class: "horas__barra", "aria-labelledby": "titulo-horas" });

  const actualizar = () => {
    const { previstos, hechos } = sumarMinutos(tareas);
    texto.textContent = `${formatearDuracion(hechos)} de ${formatearDuracion(previstos)}`;
    // Si solo hay tareas sin duración, el máximo no puede ser 0.
    barra.max = previstos || 1;
    barra.value = hechos;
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

function crearVacio() {
  return crear(
    "section",
    { class: "tarjeta hoy__vacio", "aria-labelledby": "titulo-vacio" },
    crear("h2", { id: "titulo-vacio" }, "Tu día está libre"),
    crear("p", {}, "Cuando añadas tareas, aparecerán aquí."),
  );
}
