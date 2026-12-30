// Calendario: el mes, con citas, recordatorios y trabajo programado, y la semana.
import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { COLECCIONES, DIAS } from "../modulos/colecciones.js";
import { cambiarMes, crearSemanas, ordenarCitas } from "../plan/calendario.js";
import { formatearDuracion } from "../plan/duracion.js";
import { aClave, deClave, esClave, limitesSemana, sumarDias } from "../plan/fechas.js";
import { ocurrencias } from "../plan/renovaciones.js";
import { crearCabeceraSimple, montarPantalla } from "./comunes.js";
import { crearCuadroCabecera } from "./cuadros.js";
import { abrirEditor, borrarElemento } from "./editor.js";
import { abrirExportar, eventoDeCita } from "./exportar.js";
import { crearSemana } from "./semana.js";

const formatoMes = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" });
const formatoDia = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" });
const formatoCorto = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long" });

const VISTAS = [
  { id: "mes", nombre: "Mes" },
  { id: "semana", nombre: "Semana" },
];
// Cada tipo tiene su forma, para no depender del color.
const MARCAS = [
  { id: "cita", nombre: "Cita" },
  { id: "renovacion", nombre: "Recordatorio" },
  { id: "trabajo", nombre: "Trabajo programado" },
];
const TIPOS_RENOVACION = { vence: "Vence", abre: "Se abre el plazo", cierra: "Se cierra el plazo" };

/** `id` llega en la dirección: «mes», «semana» o un día, como en #/calendario/2026-12-30. */
export function mostrarCalendario(contenedor, almacen, id) {
  const esSemana = id === "semana";
  const pestanas = crear(
    "nav",
    { class: "pestanas", "aria-label": "Vista del calendario" },
    ...VISTAS.map((vista) =>
      crear("a", { href: `#/calendario/${vista.id}`, ...((vista.id === "semana") === esSemana ? { "aria-current": "page" } : {}) }, vista.nombre),
    ),
  );
  const comun = { titulo: "Calendario", lineas: [pestanas], cabecera: crearCabeceraSimple };
  if (esSemana) {
    const { lunes, domingo } = limitesSemana(aClave(new Date()));
    return montarPantalla(contenedor, {
      ...comun,
      clase: "columnas",
      cargando: "Cargando tu semana…",
      error: "No he podido cargar tu semana",
      pedir: () => almacen.cargarSemana(),
      pintar: (semana) => [
        crear("h2", { class: "ancho-completo" }, `Del ${formatoCorto.format(deClave(lunes))} al ${formatoCorto.format(deClave(domingo))}`),
        ...crearSemana(semana),
      ],
    });
  }
  // Se mantiene al recargar la pantalla después de guardar o borrar.
  const vista = { elegido: esClave(id) ? id : aClave(new Date()) };
  return montarPantalla(contenedor, {
    ...comun,
    clase: "dos-columnas",
    cargando: "Cargando tu calendario…",
    error: "No he podido cargar tu calendario",
    pedir: () => almacen.cargarCalendario(),
    pintar: (datos, { recargar }) => crearCalendario(almacen, datos, vista, recargar),
  });
}

function crearCalendario(almacen, { conCitas, citas, renovaciones, programado }, vista, recargar) {
  const hoy = aClave(new Date());
  const citasDe = new Map();
  for (const cita of ordenarCitas(citas)) citasDe.set(cita.fecha, [...(citasDe.get(cita.fecha) ?? []), cita]);
  let renovacionesDe = new Map();
  const botones = new Map();

  const nombreMes = crear("h2", { class: "mes__nombre", "aria-live": "polite" });
  const cuadro = crear("div", { class: "mes__cuadro" });
  const tabla = crear("table", { class: "calendario__tabla" });
  const detalle = crear("section", { class: "tarjeta", "aria-live": "polite" });
  const deDia = (dia) => ({ citas: citasDe.get(dia) ?? [], renovaciones: renovacionesDe.get(dia) ?? [], programado: programado.get(dia) ?? [] });

  const elegir = (dia) => {
    botones.get(vista.elegido)?.setAttribute("aria-pressed", "false");
    vista.elegido = dia;
    botones.get(dia)?.setAttribute("aria-pressed", "true");
    detalle.replaceChildren(...crearDia(almacen, dia, deDia(dia), conCitas, recargar));
  };

  const crearCelda = (dia) => {
    if (!dia) return crear("td", {});
    const suyo = deDia(dia);
    const cuantos = { cita: suyo.citas.length, renovacion: suyo.renovaciones.length, trabajo: suyo.programado.length };
    const marcas = MARCAS.filter(({ id }) => cuantos[id]);
    const boton = crearBoton(String(Number(dia.slice(8))), () => elegir(dia), "calendario__dia");
    boton.setAttribute("aria-label", [formatoDia.format(deClave(dia)), describir(cuantos)].join(", "));
    boton.setAttribute("aria-pressed", "false");
    if (dia === hoy) boton.setAttribute("aria-current", "date");
    boton.append(crear("span", { class: "marcas", "aria-hidden": "true" }, ...marcas.map(({ id }) => crear("span", { class: `marca marca--${id}` }))));
    botones.set(dia, boton);
    return crear("td", {}, boton);
  };

  const pintarMes = () => {
    botones.clear();
    const primero = cambiarMes(vista.elegido, 0);
    const ultimo = sumarDias(cambiarMes(primero, 1), -1);
    renovacionesDe = new Map();
    for (const renovacion of renovaciones) {
      for (const { fecha, tipo } of ocurrencias(renovacion, primero, ultimo)) {
        renovacionesDe.set(fecha, [...(renovacionesDe.get(fecha) ?? []), { nombre: renovacion.nombre, tipo }]);
      }
    }
    nombreMes.textContent = formatoMes.format(deClave(primero));
    cuadro.replaceChildren(crearCuadroCabecera(deClave(primero)));
    tabla.setAttribute("aria-label", nombreMes.textContent);
    tabla.replaceChildren(
      crear("thead", {}, crear("tr", {}, ...DIAS.map(({ nombre, corto }) => crear("th", { scope: "col", abbr: nombre }, corto)))),
      crear("tbody", {}, ...crearSemanas(primero).map((semana) => crear("tr", {}, ...semana.map(crearCelda)))),
    );
    elegir(vista.elegido);
  };

  /** Va a otro mes y elige hoy, si está en él, o el día 1. */
  const irAlMes = (meses) => {
    const primero = cambiarMes(vista.elegido, meses);
    vista.elegido = primero.slice(0, 7) === hoy.slice(0, 7) ? hoy : primero;
    pintarMes();
  };
  const irAHoy = () => {
    vista.elegido = hoy;
    pintarMes();
  };

  pintarMes();
  return [
    crear(
      "section",
      { class: "tarjeta calendario" },
      crear(
        "div",
        { class: "mes" },
        cuadro,
        crearBotonIcono("anterior", "Mes anterior", () => irAlMes(-1)),
        nombreMes,
        crearBotonIcono("siguiente", "Mes siguiente", () => irAlMes(1)),
      ),
      tabla,
      crear(
        "div",
        { class: "calendario__pie" },
        crear("ul", { class: "leyenda" }, ...MARCAS.map(({ id, nombre }) => crear("li", {}, crear("span", { class: `marca marca--${id}`, "aria-hidden": "true" }), nombre))),
        crearBoton("Ir a hoy", irAHoy, "boton boton--secundario"),
      ),
    ),
    detalle,
  ];
}

/** «2 citas, 1 renovación» o «nada previsto». Lo oyen los lectores de pantalla en cada día. */
function describir({ cita, renovacion, trabajo }) {
  const partes = [];
  if (cita) partes.push(`${cita} ${cita === 1 ? "cita" : "citas"}`);
  if (renovacion) partes.push(`${renovacion} ${renovacion === 1 ? "recordatorio" : "recordatorios"}`);
  if (trabajo) partes.push("trabajo programado");
  return partes.join(", ") || "nada previsto";
}

function crearDia(almacen, dia, { citas, renovaciones, programado }, conCitas, recargar) {
  // Después de guardar o borrar, el foco vuelve a «Añadir cita».
  const alCambiar = () => recargar(["anadir-cita"]);
  const editar = async (cita) => {
    if (await abrirEditor(almacen, "citas", cita)) alCambiar();
  };
  const borrar = async (cita) => {
    if (await borrarElemento(almacen, "citas", cita)) alCambiar();
  };
  const anadir = crearBoton("Añadir cita", () => editar({ fecha: dia }));
  anadir.dataset.foco = "anadir-cita";
  const crearGrupo = (nombre, filas) => (filas.length ? [crear("h3", {}, nombre), crear("ul", { class: "lista" }, ...filas)] : []);
  const vacio = citas.length + renovaciones.length + programado.length === 0;

  return [
    crear("h2", { class: "calendario__titulo" }, formatoDia.format(deClave(dia))),
    vacio ? crear("p", {}, "No hay nada previsto este día.") : "",
    ...crearGrupo(
      "Citas",
      citas.map((cita) =>
        crearCita(cita, [
          crearBotonIcono("descargar", `Añadir «${cita.titulo}» al calendario del móvil`, () => abrirExportar(eventoDeCita(cita))),
          crearBotonIcono("editar", `Editar «${cita.titulo}»`, () => editar(cita)),
          crearBotonIcono("borrar", `Borrar «${cita.titulo}»`, () => borrar(cita)),
        ]),
      ),
    ),
    ...crearGrupo(
      "Recordatorios",
      renovaciones.map(({ nombre, tipo }) =>
        crear("li", { class: "fila" }, crear("a", { class: "fila__enlace", href: "#/recordatorios" }, nombre), crear("p", { class: "texto-suave" }, TIPOS_RENOVACION[tipo])),
      ),
    ),
    ...crearGrupo(
      "Programado",
      programado.map(({ titulo, minutos, hecha }) => {
        const duracion = minutos ? formatearDuracion(minutos) : "Sin tiempo";
        return crear(
          "li",
          { class: "elemento" },
          crear("p", { class: "elemento__texto" }, titulo),
          crear("p", { class: hecha ? "marcado--hecho" : "texto-suave" }, hecha ? `✓ ${minutos ? duracion : "Hecho"}` : duracion),
        );
      }),
    ),
    conCitas ? anadir : crear("p", { class: "texto-suave" }, "Para añadir citas, activa «Calendario» en Mis módulos."),
  ];
}

function crearCita(cita, acciones = [], conDia = false) {
  const detalle = COLECCIONES.citas.detalle(cita);
  return crear(
    "li",
    { class: "elemento" },
    crear(
      "div",
      { class: "elemento__texto" },
      crear("p", {}, cita.titulo),
      crear("p", { class: "texto-suave" }, conDia ? `${formatoDia.format(deClave(cita.fecha))} · ${detalle}` : detalle),
      cita.nota ? crear("p", { class: "texto-suave" }, cita.nota) : "",
    ),
    acciones.length ? crear("div", { class: "elemento__acciones" }, ...acciones) : "",
  );
}

/** Tarjeta con las próximas citas, para la vista de semana. Solo se leen. */
export const crearProximasCitas = (citas) =>
  crear("section", { class: "tarjeta" }, crear("h2", {}, "Próximas citas"), crear("ul", { class: "lista" }, ...citas.map((cita) => crearCita(cita, [], true))));
