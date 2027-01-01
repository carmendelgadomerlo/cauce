// «Hoy», la primera tarjeta de Inicio: todo lo que toca, con su tick, y los avisos del plan.
import { crear, crearBoton, crearBotonIcono, crearIcono } from "../dom.js";
import { buscarModulo, enZona, rutaDe } from "../modulos/catalogo.js";
import { COLECCIONES, FIGURAS } from "../modulos/colecciones.js";
import { crearAgenda } from "../plan/calendario.js";
import { formatearDuracion, sumarMinutos } from "../plan/duracion.js";
import { deClave, sumarDias } from "../plan/fechas.js";
import { crearDeportista } from "./dibujos.js";
import { abrirEditor, abrirVentana, crearControl } from "./editor.js";
import { preguntarSiTerminado } from "./lectura.js";
import { intentar, mostrarMensaje } from "./mensajes.js";
import { abrirApunte } from "./paneles.js";
import { crearRecordatorioDeHoy } from "./renovaciones.js";
import { crearGruposSuplementos } from "./rutinas.js";
import { avisar } from "./tarjetas.js";

const formatoFecha = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" });
const formatoLista = new Intl.ListFormat("es-ES");

const FILAS_A_LA_VISTA = 7;
const formatoDia = new Intl.DateTimeFormat("es-ES", { weekday: "long" });

/**
 * Lista única de lo que toca hoy. Primero las citas, por hora; después, deporte, tareas, horas de objetivos,
 * suplementos y recordatorios. Cada fila es { nodo, hecha }. Lo que tiene su tarjeta debajo no se repite aquí.
 * `vista`: { todoHoy, opciones, grupos } recuerda lo que está abierto al recargar, y `gesto`, si se mueve la figura.
 */
export function crearHoy(almacen, dia, vista, recargar) {
  const { fecha, tareas, actividades, tarjetas, pendientes, sinSitio } = dia;
  const deDeporte = actividades.filter(({ modulo }) => modulo === "deporte");
  const conTarjeta = actividades.filter(({ modulo }) => modulo !== "deporte" && tarjetas.includes(modulo));
  const sueltas = actividades.filter((una) => !deDeporte.includes(una) && !conTarjeta.includes(una));

  const editar = async (coleccion, elemento, foco) => {
    if (await abrirEditor(almacen, coleccion, elemento)) recargar([foco, `anadir-${coleccion}`]);
  };
  const crearBotonEditar = (coleccion, elemento) => {
    const foco = `editar-${elemento.id}`;
    const boton = crearBotonIcono("editar", `Editar «${elemento.titulo}»`, () => editar(coleccion, elemento, foco));
    boton.dataset.foco = foco;
    return boton;
  };
  const crearBotonEditarTarea = (tarea) => crearBotonEditar("tareas", tarea);

  const bloques = {
    deporte: deDeporte.map((actividad) => ({
      hecha: actividad.hecha,
      nodo: crearMarcable(
        actividad,
        actividad.clave,
        "Deporte",
        async (hecha) => {
          await almacen.marcarActividad(fecha, actividad.clave, hecha);
          vista.gesto = hecha;
        },
        recargar,
      ),
    })),
    suplementos: crearGruposSuplementos(almacen, dia, vista, recargar),
  };
  const orden = enZona(tarjetas, "hoy");
  const antes = orden[0] === "suplementos" ? "suplementos" : "deporte";
  const despues = antes === "deporte" ? "suplementos" : "deporte";
  const filas = [
    ...crearCitas(almacen, dia.citas, recargar, crearBotonEditar),
    ...bloques[antes],
    ...tareas.map((tarea) => ({
      hecha: tarea.hecha,
      nodo: crearMarcable(tarea, tarea.id, tarea.objetivo ?? "", (hecha) => almacen.marcarTarea(tarea.id, hecha), recargar, tarea.aMedias ? crearAMedias(almacen, tarea, fecha, recargar) : "", crearBotonEditarTarea(tarea)),
    })),
    ...sueltas.map((actividad) => ({
      hecha: actividad.hecha,
      nodo: crearMarcable(
        actividad,
        actividad.clave,
        actividad.modulo === "vision" ? "Horas de este objetivo" : buscarModulo(actividad.modulo).nombre,
        async (hecha) => {
          const acabado = await almacen.marcarActividad(fecha, actividad.clave, hecha);
          if (acabado) preguntarSiTerminado(almacen, acabado, recargar);
        },
        recargar,
      ),
    })),
    ...bloques[despues],
    ...dia.recordatorios.hoy.map((una) => ({ hecha: false, nodo: crearRecordatorioDeHoy(almacen, una, fecha, recargar) })),
  ];

  const quedan = (elementos) => {
    const { previstos, hechos } = sumarMinutos(elementos);
    return Math.max(0, previstos - hechos);
  };
  const estado = textoQuedan({
    minutos: quedan([...tareas, ...actividades]),
    deporte: quedan(deDeporte),
    sinTiempo: tareas.filter(({ minutos, hecha }) => !minutos && !hecha).length,
    todoHecho: filas.length > 0 && filas.every(({ hecha }) => hecha),
  });
  const figura = crearFigura(deDeporte, dia, vista);

  return crear(
    "section",
    { class: `tarjeta hoy${figura ? " hoy--con-figura" : ""}`, "aria-labelledby": "titulo-hoy" },
    crear("div", { class: "hoy__cabecera" }, crear("h2", { id: "titulo-hoy" }, "Hoy"), estado ? crear("p", { class: "texto-suave hoy__estado" }, estado) : ""),
    figura,
    crear("div", { class: "hoy__lista" }, ...crearListaCorta(filas, vista, recargar, pendientes.length > 0)),
    crear(
      "div",
      { class: "hoy__pie" },
      deDeporte.length && !dia.figura ? crearElegirFigura(almacen, dia.figura, () => recargar([`marcar-${deDeporte[0].clave}`])) : "",
      // Si los recordatorios están apagados, el aviso de comprar sale aquí.
      ...(dia.modulos.has("renovaciones") ? [] : dia.reposiciones.map(({ nombre, quedan: tomas }) => crear("p", { class: "texto-suave" }, `De «${nombre}» ${tomas === 1 ? "queda 1 toma" : `quedan ${tomas} tomas`}.`))),
      crearBotonesHoy(almacen, dia, vista, recargar, editar),
      ...crearPendientes(almacen, { pendientes, sinSitio }, recargar, crearBotonEditarTarea),
    ),
  );
}

/** Lo que la app ha cambiado en el plan o no cabe. Va al lado de «Hoy», para no alargar la lista. */
export const crearAvisos = (almacen, dia, recargar) => [
  ...(dia.movidas.length ? [crearAvisoMovidas(almacen, dia, recargar)] : []),
  ...(dia.aligerado ? [crearAvisoAligerado(almacen, dia, recargar)] : []),
  ...(dia.noCaben.length ? [crearNoCaben(dia.noCaben)] : []),
];

/** Con más de siete, los siguientes se abren con «Ver los 4 que faltan». */
function crearListaCorta(filas, vista, recargar, hayPendientes) {
  if (!filas.length) return [crear("p", {}, hayPendientes ? "Hoy no hay ninguna tarea." : "Tu día está libre. Cuando añadas tareas, aparecerán aquí.")];
  const faltan = filas.length - FILAS_A_LA_VISTA;
  const visibles = vista.todoHoy ? filas : filas.slice(0, FILAS_A_LA_VISTA);
  const partes = [crear("ul", { class: "lista" }, ...visibles.map(({ nodo }) => nodo))];
  if (faltan > 0) {
    const boton = crearBoton(vista.todoHoy ? "Ver menos" : faltan === 1 ? "Ver el que falta" : `Ver los ${faltan} que faltan`, () => {
      vista.todoHoy = !vista.todoHoy;
      recargar(["ver-todo-hoy"]);
    }, "boton-texto");
    boton.setAttribute("aria-expanded", String(Boolean(vista.todoHoy)));
    boton.dataset.foco = "ver-todo-hoy";
    partes.push(boton);
  }
  return partes;
}

/** Las citas, por hora. Las que no la tienen van delante: son de todo el día. */
function crearCitas(almacen, citas, recargar, crearBotonEditar) {
  const { todoElDia, conHora } = crearAgenda(citas);
  return [...todoElDia.map((cita) => ({ cita })), ...conHora].map(({ cita, libreHasta }) => {
    const detalle = [cita.hora ? "" : "Todo el día", COLECCIONES.citas.tipo(cita), cita.nota, libreHasta ? `Libre hasta las ${libreHasta}` : ""];
    const elemento = { titulo: cita.hora ? `${cita.hora} · ${cita.titulo}` : cita.titulo, hecha: Boolean(cita.hecha) };
    return {
      hecha: elemento.hecha,
      nodo: crearMarcable(elemento, `cita-${cita.id}`, detalle.filter(Boolean).join(" · "), (hecha) => almacen.marcarCita(cita.id, hecha), recargar, crearBotonEditar("citas", cita)),
    };
  });
}

/** Una sola figura: la del deporte que falta o, si ya está todo, la del último. */
function crearFigura(deDeporte, { apuntes: { deporte }, figura }, vista) {
  const { gesto } = vista;
  vista.gesto = false;
  const actual = deDeporte.find(({ hecha }) => !hecha) ?? deDeporte.at(-1);
  const tipo = deporte.find(({ id }) => actual?.clave === `deporte:${id}`)?.tipo;
  return tipo && figura && figura !== "ninguna" ? crearDeportista(tipo, figura, gesto ? "deportista--gesto" : "") : "";
}

/** «¿Qué figura prefieres?». Se pregunta una vez en la tarjeta y se cambia en el apartado de Deporte. */
export function crearElegirFigura(almacen, figura, alElegir) {
  const botones = FIGURAS.map(({ id, nombre }) => {
    const boton = crearBoton(nombre, async () => {
      if (await intentar(() => almacen.elegirFigura(id))) alElegir(id);
    }, "opcion");
    boton.dataset.foco = `figura-${id}`;
    boton.setAttribute("aria-pressed", String(id === figura));
    return boton;
  });
  return crear("div", { role: "group", "aria-label": "Figura de deporte" }, crear("p", { class: "etiqueta" }, "¿Qué figura prefieres?"), crear("div", { class: "botones" }, ...botones));
}

function crearBotonesHoy(almacen, dia, vista, recargar, editar) {
  const { fecha, modulos, actividades, apuntes: { deporte } } = dia;
  const crearAnadir = (coleccion, texto, clase) => {
    const boton = crearBoton(texto, () => editar(coleccion, { fecha }, `anadir-${coleccion}`), clase);
    boton.dataset.foco = `anadir-${coleccion}`;
    return boton;
  };
  const crearOtroDeporte = () => {
    const ids = new Set(actividades.map(({ clave }) => clave));
    const toca = ({ id }) => ids.has(`deporte:${id}`);
    const boton = crearBoton(deporte.some(toca) ? "He hecho otro tiempo de deporte" : "Apuntar deporte suelto", async () => {
      // Lo que toca hoy va primero, para apuntarlo sin buscar.
      avisar(await abrirApunte(almacen, "deporte", [...deporte.filter(toca), ...deporte.filter((uno) => !toca(uno))]), recargar, ["otro-deporte"]);
    }, "boton-texto");
    boton.dataset.foco = "otro-deporte";
    return boton;
  };
  const crearEnlace = (texto, href) => crear("a", { class: "enlace-suelto", href }, texto);
  const opciones = crear(
    "details",
    { class: "historial hoy__opciones" },
    crear("summary", { "data-foco": "opciones-hoy" }, "Más opciones"),
    crear(
      "div",
      { class: "hoy__enlaces" },
      deporte.length ? crearOtroDeporte() : "",
      crearEnlace("Ver el mes", "#/calendario/mes"),
      ...["deporte", "suplementos"].filter((id) => modulos.has(id)).map((id) => crearEnlace(`Configurar ${buscarModulo(id).nombre}`, rutaDe(buscarModulo(id)))),
      crearEnlace("Mis módulos", "#/modulos"),
    ),
  );
  opciones.open = Boolean(vista.opciones);
  opciones.addEventListener("toggle", () => (vista.opciones = opciones.open));
  return crear(
    "div",
    { class: "botones" },
    crearAnadir("tareas", "Añadir tarea", "boton"),
    modulos.has("calendario") ? crearAnadir("citas", "Añadir cita", "boton boton--secundario") : "",
    opciones,
  );
}

/** «Quedan 2 h 30 min, con 1 h de deporte, y 3 tareas sin tiempo». Lo que no tiene duración se cuenta aparte. */
function textoQuedan({ minutos, deporte, sinTiempo, todoHecho }) {
  const horas = !deporte ? "" : deporte === minutos ? " de deporte" : `, con ${formatearDuracion(deporte)} de deporte`;
  const sueltas = sinTiempo ? `${sinTiempo} ${sinTiempo === 1 ? "tarea" : "tareas"} sin tiempo` : "";
  if (minutos) return `Quedan ${formatearDuracion(minutos)}${horas}${sueltas ? `${horas.startsWith(",") ? "," : ""} y ${sueltas}` : ""}`;
  if (sueltas) return `${sinTiempo === 1 ? "Queda" : "Quedan"} ${sueltas}`;
  return todoHecho ? "Todo hecho" : "";
}

/** Una línea al final de Inicio: lo que hoy no toca y lo que está por configurar. */
export function crearNoToca({ actividades, suplementos, skincare, sinConfigurar, tarjetas, proximoDeporte }) {
  const configurado = (id) => tarjetas.includes(id) && !sinConfigurar.includes(id);
  const proximo = proximoDeporte ? ` (el ${formatoDia.format(deClave(proximoDeporte.fecha))}, ${proximoDeporte.titulo.toLowerCase()})` : "";
  const noToca = [
    configurado("deporte") && !actividades.some(({ modulo }) => modulo === "deporte") ? `deporte${proximo}` : "",
    configurado("suplementos") && !suplementos.length ? "suplementos" : "",
    configurado("skincare") && !skincare.length ? "skincare" : "",
  ].filter(Boolean);
  const pendientes = tarjetas.filter((id) => id !== "compra" && sinConfigurar.includes(id)).map(buscarModulo);
  if (!noToca.length && !pendientes.length) return "";
  return crear(
    "section",
    { class: "tarjeta no-toca", "aria-label": "Lo que hoy no toca" },
    noToca.length ? crear("p", {}, `Hoy no toca: ${formatoLista.format(noToca)}.`) : "",
    pendientes.length ? crear("p", {}, "Por configurar: ", ...pendientes.flatMap((modulo, indice) => [indice ? ", " : "", crear("a", { class: "enlace-suelto", href: rutaDe(modulo), "aria-label": `Configurar ${modulo.nombre}` }, modulo.nombre)]), ".") : "",
  );
}

/** Guarda lo que se ha hecho de una tarea y pasa el resto a otro día. */
function crearAMedias(almacen, { id, titulo, minutos }, hoy, recargar) {
  const pedir = () =>
    abrirVentana("Dejar a medias", (cerrar) => {
      const campo = crearControl({ id: "hechos", etiqueta: "¿Cuánto has hecho?", tipo: "duracion", obligatorio: true, maximo: 23 }, 0);
      const error = crear("p", { class: "formulario__error", role: "alert" });
      const formulario = crear(
        "form",
        { class: "pila" },
        crear("p", {}, `«${titulo}» dura ${formatearDuracion(minutos)}. Guardo lo hecho y busco otro día para lo que falta.`),
        campo.nodo,
        error,
        crear("div", { class: "botones" }, crear("button", { class: "boton", type: "submit" }, "Guardar"), crearBoton("Cancelar", () => cerrar(), "boton boton--secundario")),
      );
      formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        if (campo.leer() >= minutos) {
          error.textContent = "Si la has hecho entera, márcala con el tick.";
          return;
        }
        try {
          cerrar(await almacen.dejarAMedias(id, campo.leer()));
        } catch {
          error.textContent = "No he podido guardar. Vuelve a intentarlo.";
        }
      });
      return formulario;
    });
  const boton = crearBotonIcono("medias", `Dejar a medias «${titulo}»`, async () => {
    const cambio = await pedir();
    if (!cambio) return;
    recargar([`marcar-${id}`]);
    mostrarMensaje(`Guardado. Lo que falta: ${textoPartes(cambio.partes, hoy)}.`, async () => {
      await cambio.deshacer();
      recargar([`a-medias-${id}`]);
    });
  });
  boton.dataset.foco = `a-medias-${id}`;
  return boton;
}

/** Fila con tick. `elemento` puede ser una tarea o una actividad de un módulo. */
export function crearMarcable(elemento, clave, detalle, guardar, recargar, ...acciones) {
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
  /** Una tarea que no se parte y dura más que el máximo del día: no la muevo, doy opciones. */
  const crearLarga = (tarea) => {
    const elegir = async (accion, mensaje) => {
      if (!(await intentar(accion))) return;
      recargar([`marcar-${tarea.id}`]);
      mostrarMensaje(mensaje);
    };
    const crearOpcion = (texto, alPulsar) => {
      const boton = crearBoton(texto, alPulsar, "boton boton--secundario");
      boton.setAttribute("aria-label", `${texto}: «${tarea.titulo}»`);
      return boton;
    };
    return crear(
      "div",
      {},
      crear("p", {}, "Es más larga que tus horas máximas al día, así que no cabe entera en ninguno."),
      crear(
        "div",
        { class: "botones" },
        crearOpcion("Partirla", () => elegir(() => almacen.partirTarea(tarea.id), "La he repartido en los días con hueco.")),
        crearOpcion("Cambiar su duración", () => editar(tarea)),
        crearOpcion("Ampliar hoy", () => elegir(() => almacen.ampliarHoy(tarea.id), "Pasa a hoy, con más horas solo para este día.")),
      ),
    );
  };
  const editar = async (tarea) => {
    if (await abrirEditor(almacen, "tareas", tarea)) recargar([`editar-${tarea.id}`, "anadir-tarea"]);
  };
  const filas = pendientes.map((tarea) =>
    crear(
      "li",
      { class: "elemento" },
      crear(
        "div",
        { class: "elemento__texto" },
        crear("p", {}, tarea.titulo),
        crear("p", { class: "texto-suave" }, `${formatoFecha.format(deClave(tarea.fecha))} · ${tarea.minutos ? formatearDuracion(tarea.minutos) : "Sin tiempo"}`),
        tarea.larga ? crearLarga(tarea) : "",
      ),
      crear("div", { class: "elemento__acciones" }, tarea.larga ? "" : crearBoton("Pasar a hoy", () => pasarAHoy(tarea), "boton boton--secundario"), crearBotonEditar(tarea)),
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

const describirMovida = ({ titulo, partes }, hoy) => `«${titulo}»: ${textoPartes(partes, hoy)}.`;

/** «1 h a mañana y 30 min al viernes». Una tarea sin duración solo dice el día. */
const textoPartes = (partes, hoy) =>
  formatoLista.format(partes.map(({ minutos, fecha }) => (minutos ? `${formatearDuracion(minutos)} ${textoDestino(fecha, hoy)}` : textoDestino(fecha, hoy))));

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
