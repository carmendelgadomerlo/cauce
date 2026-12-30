import { crear, crearBoton, crearBotonIcono, crearIcono } from "../dom.js";
import { buscarModulo } from "../modulos/catalogo.js";
import { formatearDuracion, sumarMinutos } from "../plan/duracion.js";
import { deClave, sumarDias } from "../plan/fechas.js";
import { crearAgua } from "./agua.js";
import { crearTarjetaCitas } from "./calendario.js";
import { actualizarBarra, crearBarra, montarPantalla, textoHoras } from "./comunes.js";
import { abrirEditor } from "./editor.js";
import { intentar, mostrarMensaje } from "./mensajes.js";
import { crearSkincare, crearSuplementos } from "./rutinas.js";

const ENERGIA_BAJA = 2; // Con 1 o 2 se ofrece aligerar el día.
const NIVELES_ENERGIA = ["Muy baja", "Baja", "Media", "Alta", "Muy alta"];

const formatoFecha = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" });
const formatoLista = new Intl.ListFormat("es-ES");

export function mostrarHoy(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Hoy",
    lineas: [
      crear("p", { class: "cabecera__dato" }, formatoFecha.format(new Date())),
      crear("p", {}, "Este es tu día, a tu ritmo."),
    ],
    clase: "dos-columnas",
    cargando: "Cargando tu día…",
    error: "No he podido cargar tu día",
    pedir: () => almacen.cargarDia(),
    pintar: (dia, pantalla) => crearDia(almacen, dia, pantalla),
  });
}

function crearDia(almacen, dia, { recargar }) {
  const horas = crearHoras([...dia.tareas, ...dia.actividades]);
  const lateral = [];
  if (dia.modulos.has("energia")) lateral.push(crearEnergia(almacen, dia, recargar));
  if (dia.vasos) lateral.push(crearAgua(almacen, dia));
  if (horas.hayMinutos) lateral.push(horas.tarjeta);
  if (dia.proyectos.length) lateral.push(crearProyectos(dia.proyectos));

  const partes = [];
  if (dia.citas.length) {
    partes.push(crearTarjetaCitas("Citas de hoy", dia.citas, { clase: "tarjeta ancho-completo", fecha: dia.fecha }));
  }
  if (dia.movidas.length) partes.push(crearAvisoMovidas(almacen, dia, recargar));
  if (dia.aligerado) partes.push(crearAvisoAligerado(almacen, dia, recargar));
  if (dia.noCaben.length) partes.push(crearNoCaben(dia.noCaben));
  if (lateral.length) partes.push(crear("div", { class: "pila" }, ...lateral));
  const principal = crear("div", { class: "pila" }, crearTareas(almacen, dia, horas.actualizar, recargar));
  if (dia.suplementos.length) principal.append(crearSuplementos(almacen, dia));
  if (dia.skincare.length) principal.append(crearSkincare(almacen, dia));
  if (!lateral.length) principal.classList.add("ancho-completo");
  partes.push(principal);
  if (dia.sinConfigurar.length) partes.push(crearSinConfigurar(dia.sinConfigurar));
  return partes;
}

/** Tareas que la app ha movido hoy porque quedaron sin hacer. */
function crearAvisoMovidas(almacen, { movidas, fecha }, recargar) {
  return crearAviso({
    titulo: `He movido ${movidas.length === 1 ? "una tarea" : `${movidas.length} tareas`} sin hacer`,
    frases: movidas.map((movida) => describirMovida(movida, fecha)),
    deshacer: () => almacen.deshacerMovidas(),
    deshecho: "Deshecho. Tus tareas vuelven a pendientes.",
    aceptar: () => almacen.aceptarMovidas(),
    recargar,
  });
}

/** Lo que se ha pasado a otros días al aligerar. */
function crearAvisoAligerado(almacen, { aligerado, fecha }, recargar) {
  return crearAviso({
    titulo: "He aligerado tu día",
    frases: [
      ...aligerado.movidas.map((movida) => describirMovida(movida, fecha)),
      ...aligerado.objetivos.map(({ titulo, minutos }) => `«${titulo}»: ${formatearDuracion(minutos)} menos hoy, que se reparten en otros días.`),
    ],
    deshacer: () => almacen.deshacerAligerado(),
    deshecho: "Deshecho. Tu día vuelve a estar como antes.",
    aceptar: () => almacen.aceptarAligerado(),
    recargar,
  });
}

function describirMovida({ titulo, partes }, hoy) {
  const sitios = partes.map((parte) => `${formatearDuracion(parte.minutos)} ${textoDestino(parte.fecha, hoy)}`);
  return `«${titulo}»: ${formatoLista.format(sitios)}.`;
}

/** Aviso de algo que ha cambiado en el plan, con la opción de deshacerlo. */
function crearAviso({ titulo, frases, deshacer, deshecho, aceptar, recargar }) {
  return crear(
    "section",
    { class: "aviso ancho-completo", "aria-label": titulo },
    crearIcono("M4 12h15M13 6l6 6-6 6", "aviso__icono"),
    crear(
      "div",
      { class: "aviso__texto" },
      crear("h2", { class: "aviso__titulo" }, titulo),
      crear("ul", {}, ...frases.map((frase) => crear("li", {}, frase))),
    ),
    crear(
      "div",
      { class: "aviso__acciones" },
      crearBoton("Deshacer", async () => {
        if (!(await intentar(deshacer))) return;
        mostrarMensaje(deshecho);
        recargar();
      }),
      crearBoton("Entendido", async () => {
        if (await intentar(aceptar)) recargar();
      }),
    ),
  );
}

/** «a hoy», «a mañana» o «al viernes 1 de enero». */
function textoDestino(dia, hoy) {
  if (dia === hoy) return "a hoy";
  if (dia === sumarDias(hoy, 1)) return "a mañana";
  return `al ${formatoFecha.format(deClave(dia)).replace(",", "")}`;
}

/** Objetivos cuyas horas no caben. La app no cambia nada: lleva a sus opciones. */
function crearNoCaben(objetivos) {
  return crear(
    "section",
    { class: "tarjeta ancho-completo" },
    crear("h2", {}, "Horas que no caben"),
    crear(
      "ul",
      { class: "lista" },
      ...objetivos.map(({ id, titulo, falta, porSemana }) =>
        crear(
          "li",
          { class: "proxima" },
          crear("p", {}, titulo),
          crear("p", { class: "texto-suave" }, `${formatearDuracion(falta)} sin sitio ${porSemana ? "esta semana" : "antes de su fecha límite"}`),
          crear("a", { class: "enlace-suelto", href: `#/vision/${id}`, "aria-label": `Ver opciones para «${titulo}»` }, "Ver opciones"),
        ),
      ),
    ),
  );
}

function crearEnergia(almacen, dia, recargar) {
  const resumen = crear("p", { class: "texto-suave", "aria-live": "polite" });
  const oferta = crear("div", { class: "energia__oferta", "aria-live": "polite" });
  let elegido = dia.energia;
  const controles = [];

  const actualizar = () => {
    controles.forEach((control, indice) => {
      control.checked = elegido === indice + 1;
    });
    resumen.textContent = elegido
      ? `Hoy: ${elegido}, ${NIVELES_ENERGIA[elegido - 1].toLowerCase()}.`
      : "Puedes marcarla o dejarla sin marcar.";
    const esBaja = elegido && elegido <= ENERGIA_BAJA;
    oferta.replaceChildren(...(esBaja ? crearOferta(almacen, dia.aligerar, recargar) : []));
  };

  const opciones = NIVELES_ENERGIA.map((nombre, indice) => {
    const nivel = indice + 1;
    const control = crear("input", { class: "energia__control", type: "radio", name: "energia", value: nivel });
    controles.push(control);
    control.addEventListener("change", async () => {
      if (await intentar(() => almacen.guardarEnergia(dia.fecha, nivel))) elegido = nivel;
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
    { class: "tarjeta", "aria-labelledby": "titulo-energia" },
    crear("h2", { id: "titulo-energia" }, "¿Cómo estás de energía?"),
    crear("div", { class: "energia", role: "radiogroup", "aria-labelledby": "titulo-energia" }, ...opciones),
    resumen,
    oferta,
  );
}

/** Con poca energía se ofrece aligerar. La app no lo hace sola. */
function crearOferta(almacen, aligerar, recargar) {
  if (aligerar === "no") {
    return [crear("p", {}, "No puedo pasar a otro día lo que requiere concentración: no hay sitio o llegarías tarde a un objetivo.")];
  }
  if (aligerar !== "si") return [];
  return [
    crear("p", {}, "Si quieres, paso a otros días lo que requiere concentración."),
    crearBoton("Aligerar el día", async () => {
      if (!(await intentar(() => almacen.aligerarDia()))) return;
      mostrarMensaje("He aligerado tu día.");
      recargar();
    }),
  ];
}

function crearHoras(elementos) {
  const texto = crear("p", { class: "texto-grande", "aria-live": "polite" });
  const barra = crearBarra("Horas hechas hoy", 0, 0);

  const actualizar = () => {
    const { previstos, hechos } = sumarMinutos(elementos);
    texto.textContent = textoHoras(hechos, previstos);
    actualizarBarra(barra, hechos, previstos);
  };

  actualizar();
  return {
    tarjeta: crear(
      "section",
      { class: "tarjeta", "aria-labelledby": "titulo-horas" },
      crear("h2", { id: "titulo-horas" }, "Horas hechas"),
      texto,
      barra,
    ),
    actualizar,
    hayMinutos: elementos.some((elemento) => elemento.minutos > 0),
  };
}

function crearSinConfigurar(ids) {
  return crear(
    "section",
    { class: "tarjeta ancho-completo" },
    crear("h2", {}, "Por configurar"),
    crear("p", {}, "Estos módulos están activos, pero vacíos."),
    crear(
      "ul",
      { class: "lista" },
      ...ids.map((id) =>
        crear("li", {}, crear("a", { class: "enlace-suelto", href: `#/configurar/${id}` }, `Configurar ${buscarModulo(id).nombre.toLowerCase()}`)),
      ),
    ),
  );
}

function crearProyectos(proyectos) {
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Siguiente paso de tus proyectos"),
    crear(
      "ul",
      { class: "lista" },
      ...proyectos.map((proyecto) =>
        crear("li", { class: "proxima" }, crear("p", {}, proyecto.siguiente), crear("p", { class: "texto-suave" }, proyecto.nombre)),
      ),
    ),
  );
}

function crearTareas(almacen, dia, alCambiar, recargar) {
  const editar = async (tarea) => {
    if (await abrirEditor(almacen, "tareas", tarea)) recargar();
  };
  const crearBotonEditar = (tarea) => crearBotonIcono("editar", `Editar «${tarea.titulo}»`, () => editar(tarea));

  const tarjeta = crear(
    "section",
    { class: "tarjeta", "aria-labelledby": "titulo-tareas" },
    crear("h2", { id: "titulo-tareas" }, "Tareas"),
  );
  const anadirGrupo = (nombre, filas) => {
    if (filas.length === 0) return;
    if (nombre) tarjeta.append(crear("h3", {}, nombre));
    tarjeta.append(crear("ul", { class: "lista" }, ...filas));
  };

  if (dia.tareas.length + dia.actividades.length + dia.pendientes.length === 0) {
    tarjeta.append(crear("p", {}, "Tu día está libre. Cuando añadas tareas, aparecerán aquí."));
  }

  anadirGrupo(
    "",
    dia.tareas.map((tarea) =>
      crearMarcable(tarea, (hecha) => almacen.marcarTarea(tarea.id, hecha), alCambiar, crearBotonEditar(tarea)),
    ),
  );
  for (const id of new Set(dia.actividades.map((actividad) => actividad.modulo))) {
    anadirGrupo(
      id === "vision" ? "Para tus objetivos" : buscarModulo(id).nombre,
      dia.actividades
        .filter((actividad) => actividad.modulo === id)
        .map((actividad) =>
          crearMarcable(actividad, (hecha) => almacen.marcarActividad(dia.fecha, actividad.clave, hecha), alCambiar),
        ),
    );
  }
  tarjeta.append(crearBoton("Añadir tarea", () => editar({ fecha: dia.fecha })));

  anadirGrupo(
    "Pendientes de otros días",
    dia.pendientes.map((tarea) =>
      crear(
        "li",
        { class: "elemento" },
        crear(
          "div",
          { class: "elemento__texto" },
          crear("p", {}, tarea.titulo),
          crear("p", { class: "texto-suave" }, `${formatoFecha.format(deClave(tarea.fecha))} · ${formatearDuracion(tarea.minutos)}`),
        ),
        crear(
          "div",
          { class: "elemento__acciones" },
          crearBoton(
            "Pasar a hoy",
            async () => {
              if (!(await intentar(() => almacen.pasarAHoy(tarea.id)))) return;
              mostrarMensaje(`«${tarea.titulo}» pasa a hoy.`);
              recargar();
            },
            "boton boton--secundario",
          ),
          crearBotonEditar(tarea),
        ),
      ),
    ),
  );
  if (dia.sinSitio) {
    const { maximo } = dia.sinSitio;
    tarjeta.append(
      crear(
        "p",
        {},
        "No he encontrado sitio para todo lo pendiente. ",
        maximo ? `Cabría con ${formatearDuracion(maximo)} al día como máximo. ` : "Puedes pasarlo a hoy o cambiar su día. ",
        maximo ? crear("a", { class: "enlace-suelto", href: "#/ajustes" }, "Cambiar en Ajustes") : "",
      ),
    );
  }
  return tarjeta;
}

/** Fila con tick. `elemento` puede ser una tarea o una actividad de un módulo. */
function crearMarcable(elemento, guardar, alCambiar, ...acciones) {
  const casilla = crear("input", { class: "tarea__casilla", type: "checkbox" });
  casilla.checked = elemento.hecha;
  casilla.addEventListener("change", async () => {
    const hecha = casilla.checked;
    const bien = await intentar(
      () => guardar(hecha),
      () => {
        casilla.checked = !hecha;
      },
    );
    if (!bien) return;
    elemento.hecha = hecha;
    alCambiar();
  });

  const duracion = elemento.minutos ? formatearDuracion(elemento.minutos) : "A lo largo del día";
  const detalle = crear(
    "span",
    { class: "tarea__detalle" },
    `${duracion} `,
    crear("span", { class: "tarea__estado", "aria-hidden": "true" }, "✓ Hecho"),
  );
  return crear(
    "li",
    { class: "tarea-fila" },
    crear("label", { class: "tarea" }, casilla, crear("span", { class: "tarea__texto" }, `${elemento.titulo} `, detalle)),
    ...acciones,
  );
}
