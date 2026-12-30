// «Tu día» en Inicio: la agenda con hora, las tareas para cuando se pueda y los avisos del plan.
import { crear, crearBoton, crearBotonIcono, crearIcono } from "../dom.js";
import { buscarModulo } from "../modulos/catalogo.js";
import { COLECCIONES } from "../modulos/colecciones.js";
import { crearAgenda } from "../plan/calendario.js";
import { formatearDuracion, sumarMinutos } from "../plan/duracion.js";
import { deClave, sumarDias } from "../plan/fechas.js";
import { crearTituloSeccion } from "./comunes.js";
import { abrirEditor, abrirVentana, crearControl } from "./editor.js";
import { crearOferta, esEnergiaBaja } from "./energia.js";
import { preguntarSiTerminado } from "./lectura.js";
import { intentar, mostrarMensaje } from "./mensajes.js";
import { crearRecordatorioDeHoy } from "./renovaciones.js";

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
  const { fecha, tareas, actividades, tarjetas, pendientes, sinSitio } = dia;
  const recordatorios = dia.recordatorios.hoy;
  // Lo que ya tiene su tarjeta arriba no se repite aquí, pero sus horas cuentan en el día.
  const deTarjeta = actividades.filter(({ modulo }) => tarjetas.includes(modulo));
  const quedan = (elementos) => {
    const { previstos, hechos } = sumarMinutos(elementos);
    return Math.max(0, previstos - hechos);
  };
  const estado = textoQuedan({
    minutos: quedan([...tareas, ...actividades]),
    deporte: quedan(deTarjeta.filter(({ modulo }) => modulo === "deporte")),
    sinTiempo: tareas.filter(({ minutos, hecha }) => !minutos && !hecha).length,
    recordatorios: recordatorios.length,
    hayAlgo: tareas.length + actividades.length > 0,
  });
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
      crearMarcable(tarea, tarea.id, tarea.objetivo ?? "", (hecha) => almacen.marcarTarea(tarea.id, hecha), recargar, crearBotonEditar(tarea), tarea.aMedias ? crearAMedias(almacen, tarea, fecha, recargar) : ""),
    ),
    ...recordatorios.map((una) => crearRecordatorioDeHoy(almacen, una, fecha, recargar)),
    ...actividades.filter((actividad) => !deTarjeta.includes(actividad)).map((actividad) =>
      crearMarcable(
        actividad,
        actividad.clave,
        actividad.modulo === "vision" ? "Horas de este objetivo" : buscarModulo(actividad.modulo).nombre,
        async (hecha) => {
          const acabado = await almacen.marcarActividad(fecha, actividad.clave, hecha);
          if (acabado) preguntarSiTerminado(almacen, acabado, recargar);
        },
        recargar,
      ),
    ),
  ];
  const anadir = crearBoton("Añadir tarea", () => editar({ fecha }, "anadir-tarea"), "boton boton--secundario");
  anadir.dataset.foco = "anadir-tarea";

  return crear(
    "section",
    { class: "tarjeta", "aria-labelledby": "titulo-cuando-puedas" },
    crear("h3", { id: "titulo-cuando-puedas" }, `Cuando puedas${estado}`),
    marcables.length
      ? crear("ul", { class: "lista" }, ...marcables)
      : crear("p", {}, pendientes.length || deTarjeta.length ? "Hoy no hay ninguna tarea." : "Tu día está libre. Cuando añadas tareas, aparecerán aquí."),
    anadir,
    ...crearPendientes(almacen, { pendientes, sinSitio }, recargar, crearBotonEditar),
  );
}

/** « · quedan 2 h 30 min, con 1 h de deporte, y 3 tareas sin tiempo». Lo que no tiene duración se cuenta aparte. */
function textoQuedan({ minutos, deporte, sinTiempo, recordatorios, hayAlgo }) {
  const horas = !deporte ? "" : deporte === minutos ? " de deporte" : `, con ${formatearDuracion(deporte)} de deporte`;
  const sueltas = sinTiempo ? `${sinTiempo} ${sinTiempo === 1 ? "tarea" : "tareas"} sin tiempo` : "";
  if (minutos) return ` · quedan ${formatearDuracion(minutos)}${horas}${sueltas ? `${horas.startsWith(",") ? "," : ""} y ${sueltas}` : ""}`;
  if (sueltas) return ` · ${sinTiempo === 1 ? "queda" : "quedan"} ${sueltas}`;
  // Los recordatorios no suman horas, pero con uno pendiente no está todo hecho.
  return hayAlgo && !recordatorios ? " · todo hecho" : "";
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
  const boton = crearBoton("Dejar a medias", async () => {
    const cambio = await pedir();
    if (!cambio) return;
    recargar([`marcar-${id}`]);
    mostrarMensaje(`Guardado. Lo que falta: ${textoPartes(cambio.partes, hoy)}.`, async () => {
      await cambio.deshacer();
      recargar([`a-medias-${id}`]);
    });
  }, "boton-texto tarea-fila__medias");
  boton.setAttribute("aria-label", `Dejar a medias «${titulo}»`);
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
