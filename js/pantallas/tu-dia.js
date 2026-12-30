// «Tu día» en Inicio: la agenda con hora, las tareas para cuando se pueda y los avisos del plan.
import { crear, crearBoton, crearBotonIcono, crearIcono } from "../dom.js";
import { buscarModulo } from "../modulos/catalogo.js";
import { COLECCIONES } from "../modulos/colecciones.js";
import { crearAgenda } from "../plan/calendario.js";
import { formatearDuracion, sumarMinutos } from "../plan/duracion.js";
import { deClave, sumarDias } from "../plan/fechas.js";
import { crearTituloSeccion } from "./comunes.js";
import { abrirEditor } from "./editor.js";
import { crearOferta, esEnergiaBaja } from "./energia.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

const formatoFecha = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" });
const formatoLista = new Intl.ListFormat("es-ES");

export function crearTuDia(almacen, dia, recargar) {
  const avisos = [];
  if (dia.movidas.length) avisos.push(crearAvisoMovidas(almacen, dia, recargar));
  if (dia.aligerado) avisos.push(crearAvisoAligerado(almacen, dia, recargar));
  if (dia.noCaben.length) avisos.push(crearNoCaben(dia.noCaben));
  if (esEnergiaBaja(dia.energia) && dia.aligerar) {
    avisos.push(crear("div", { class: "aviso" }, ...crearOferta(almacen, dia.aligerar, recargar)));
  }
  return crear(
    "section",
    { "aria-labelledby": "titulo-tu-dia" },
    crearTituloSeccion("titulo-tu-dia", "Tu día", { href: "#/calendario/mes", texto: "Ver el mes" }),
    ...avisos,
    crear(
      "div",
      { class: "tu-dia" },
      dia.modulos.has("calendario") ? crearConHora(almacen, dia, recargar) : "",
      crearCuandoPuedas(almacen, dia, recargar),
    ),
  );
}

// --- Con hora

function crearConHora(almacen, { citas, fecha }, recargar) {
  const { todoElDia, conHora } = crearAgenda(citas);
  const editar = async (cita) => {
    if (await abrirEditor(almacen, "citas", cita)) recargar([`cita-${cita.id}`, "anadir-cita"]);
  };
  const crearCita = (cita) => {
    // La cita entera es el botón para editarla.
    const boton = crearBoton("", () => editar(cita), "agenda__cita");
    const detalle = [COLECCIONES.citas.tipo(cita), cita.nota].filter(Boolean).join(" · ");
    boton.append(crear("strong", {}, cita.titulo), " ", crear("span", { class: "tarea__detalle" }, detalle));
    boton.dataset.foco = `cita-${cita.id}`;
    return boton;
  };
  const anadir = crearBoton("Añadir cita", () => editar({ fecha }), "boton boton--secundario");
  anadir.dataset.foco = "anadir-cita";

  return crear(
    "section",
    { class: "tarjeta", "aria-labelledby": "titulo-con-hora" },
    crear("h3", { id: "titulo-con-hora" }, "Con hora"),
    citas.length
      ? crear(
          "ul",
          { class: "agenda" },
          ...todoElDia.map((cita) => crear("li", {}, crear("span", { class: "agenda__hora" }, "Todo el día"), crearCita(cita))),
          ...conHora.map(({ cita, libreHasta }) =>
            crear(
              "li",
              {},
              crear("time", { class: "agenda__hora", datetime: cita.hora }, cita.hora),
              crearCita(cita),
              libreHasta ? crear("p", { class: "agenda__hueco" }, `Libre hasta las ${libreHasta}`) : "",
            ),
          ),
        )
      : crear("p", {}, "Hoy no tienes citas."),
    anadir,
  );
}

// --- Cuando puedas

function crearCuandoPuedas(almacen, dia, recargar) {
  const { fecha, tareas, actividades, pendientes, sinSitio } = dia;
  const { previstos, hechos } = sumarMinutos([...tareas, ...actividades]);
  const quedan = previstos - hechos;
  const editar = async (tarea, foco) => {
    if (await abrirEditor(almacen, "tareas", tarea)) recargar([foco, "anadir-tarea"]);
  };
  const crearBotonEditar = (tarea) => {
    const foco = `editar-${tarea.id}`;
    const boton = crearBotonIcono("editar", `Editar «${tarea.titulo}»`, () => editar(tarea, foco));
    boton.dataset.foco = foco;
    return boton;
  };
  const marcables = [
    ...tareas.map((tarea) =>
      crearMarcable(tarea, tarea.id, tarea.objetivo ?? "", (hecha) => almacen.marcarTarea(tarea.id, hecha), recargar, crearBotonEditar(tarea)),
    ),
    ...actividades.map((actividad) =>
      crearMarcable(
        actividad,
        actividad.clave,
        actividad.modulo === "vision" ? "Horas de este objetivo" : buscarModulo(actividad.modulo).nombre,
        (hecha) => almacen.marcarActividad(fecha, actividad.clave, hecha),
        recargar,
      ),
    ),
  ];
  const anadir = crearBoton("Añadir tarea", () => editar({ fecha }, "anadir-tarea"), "boton boton--secundario");
  anadir.dataset.foco = "anadir-tarea";
  const estado = quedan > 0 ? ` · quedan ${formatearDuracion(quedan)}` : previstos ? " · todo hecho" : "";

  return crear(
    "section",
    { class: "tarjeta", "aria-labelledby": "titulo-cuando-puedas" },
    crear("h3", { id: "titulo-cuando-puedas" }, `Cuando puedas${estado}`),
    marcables.length
      ? crear("ul", { class: "lista" }, ...marcables)
      : crear("p", {}, pendientes.length ? "Hoy no hay nada previsto." : "Tu día está libre. Cuando añadas tareas, aparecerán aquí."),
    anadir,
    ...crearPendientes(almacen, { pendientes, sinSitio }, recargar, crearBotonEditar),
  );
}

/** Fila con tick. `elemento` puede ser una tarea o una actividad de un módulo. */
function crearMarcable(elemento, clave, detalle, guardar, recargar, ...acciones) {
  const casilla = crear("input", { class: "tarea__casilla", type: "checkbox", "data-foco": `marcar-${clave}` });
  casilla.checked = elemento.hecha;
  casilla.addEventListener("change", async () => {
    const hecha = casilla.checked;
    const bien = await intentar(
      () => guardar(hecha),
      () => {
        casilla.checked = !hecha;
      },
    );
    // Marcar cambia también las tarjetas, las horas que quedan y la montaña.
    if (bien) recargar([`marcar-${clave}`]);
  });

  const { minutos, apuntado = 0, hecha } = elemento;
  const duracion = !minutos && !apuntado ? "" : formatearDuracion(Math.max(minutos, apuntado));
  const aMedias = apuntado && !hecha ? `Llevas ${formatearDuracion(apuntado)}` : "";
  return crear(
    "li",
    { class: "tarea-fila" },
    crear(
      "label",
      { class: "tarea" },
      casilla,
      crear(
        "span",
        { class: "tarea__texto" },
        `${elemento.titulo} `,
        crear("span", { class: "tarea__detalle" }, [detalle, aMedias].filter(Boolean).join(" · "), " ", crear("span", { class: "tarea__estado", "aria-hidden": "true" }, "✓ Hecho")),
      ),
      duracion ? crear("span", { class: "tarea__duracion" }, duracion) : "",
    ),
    ...acciones,
  );
}

function crearPendientes(almacen, { pendientes, sinSitio }, recargar, crearBotonEditar) {
  if (!pendientes.length) return [];
  const pasarAHoy = async (tarea) => {
    if (!(await intentar(() => almacen.pasarAHoy(tarea.id)))) return;
    mostrarMensaje(`«${tarea.titulo}» pasa a hoy.`);
    recargar([`marcar-${tarea.id}`]);
  };
  const filas = pendientes.map((tarea) =>
    crear(
      "li",
      { class: "elemento" },
      crear(
        "div",
        { class: "elemento__texto" },
        crear("p", {}, tarea.titulo),
        crear("p", { class: "texto-suave" }, `${formatoFecha.format(deClave(tarea.fecha))} · ${formatearDuracion(tarea.minutos)}`),
      ),
      crear("div", { class: "elemento__acciones" }, crearBoton("Pasar a hoy", () => pasarAHoy(tarea), "boton boton--secundario"), crearBotonEditar(tarea)),
    ),
  );
  const nota = sinSitio
    ? crear(
        "p",
        {},
        "No he encontrado sitio para todo lo pendiente. ",
        sinSitio.maximo ? `Cabría con ${formatearDuracion(sinSitio.maximo)} al día como máximo. ` : "Puedes pasarlo a hoy o cambiar su día. ",
        sinSitio.maximo ? crear("a", { class: "enlace-suelto", href: "#/ajustes" }, "Cambiar en Ajustes") : "",
      )
    : "";
  return [crear("h3", {}, "Pendientes de otros días"), crear("ul", { class: "lista" }, ...filas), nota];
}

// --- Avisos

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
    { class: "aviso", "aria-label": titulo },
    crearIcono("M4 12h15M13 6l6 6-6 6", "aviso__icono"),
    crear(
      "div",
      { class: "aviso__texto" },
      crear("h3", { class: "aviso__titulo" }, titulo),
      crear("ul", {}, ...frases.map((frase) => crear("li", {}, frase))),
    ),
    crear(
      "div",
      { class: "aviso__acciones" },
      crearBoton("Deshacer", async () => {
        if (!(await intentar(deshacer))) return;
        mostrarMensaje(deshecho);
        recargar(["anadir-tarea"]);
      }, "boton boton--secundario"),
      crearBoton("Entendido", async () => {
        if (await intentar(aceptar)) recargar(["anadir-tarea"]);
      }, "boton boton--secundario"),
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
    { class: "aviso", "aria-label": "Horas que no caben" },
    crear("h3", { class: "aviso__titulo" }, "Horas que no caben"),
    crear(
      "ul",
      { class: "lista ancho-completo" },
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
