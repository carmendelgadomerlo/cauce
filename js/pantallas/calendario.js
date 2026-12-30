// Calendario: vista de mes, citas de cada día, y las listas de citas de Hoy y de Semana.
import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { COLECCIONES, DIAS } from "../modulos/colecciones.js";
import { cambiarMes, crearSemanas, ordenarCitas } from "../plan/calendario.js";
import { aClave, deClave, esClave } from "../plan/fechas.js";
import { montarPantalla } from "./comunes.js";
import { mostrarSemana } from "./semana.js";
import { abrirEditor, borrarElemento } from "./editor.js";

const formatoMes = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" });
const formatoDia = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" });

const contarCitas = (cuantas) => `${cuantas} ${cuantas === 1 ? "cita" : "citas"}`;

/** `fecha` llega en la dirección: #/calendario/2026-12-30. */
export function mostrarCalendario(contenedor, almacen, fecha) {
  if (fecha === "semana") return mostrarSemana(contenedor, almacen);
  // Se mantiene al recargar la pantalla después de guardar o borrar.
  const vista = { elegido: esClave(fecha) ? fecha : aClave(new Date()) };
  return montarPantalla(contenedor, {
    titulo: "Calendario",
    lineas: [],
    clase: "dos-columnas",
    cargando: "Cargando tus citas…",
    error: "No he podido cargar tus citas",
    pedir: () => almacen.listar("citas"),
    pintar: (citas, { recargar }) => crearCalendario(almacen, citas, vista, recargar),
  });
}

function crearCalendario(almacen, citas, vista, recargar) {
  const hoy = aClave(new Date());
  const porDia = new Map();
  for (const cita of ordenarCitas(citas)) porDia.set(cita.fecha, [...(porDia.get(cita.fecha) ?? []), cita]);
  const botones = new Map();

  const nombreMes = crear("h2", { class: "calendario__mes", "aria-live": "polite" });
  const tabla = crear("table", { class: "calendario__tabla" });
  const detalle = crear("section", { class: "tarjeta", "aria-live": "polite" });

  const elegir = (dia) => {
    botones.get(vista.elegido)?.setAttribute("aria-pressed", "false");
    vista.elegido = dia;
    botones.get(dia)?.setAttribute("aria-pressed", "true");
    detalle.replaceChildren(...crearDia(almacen, dia, porDia.get(dia) ?? [], recargar));
  };

  const crearCelda = (dia) => {
    if (!dia) return crear("td", {});
    const cuantas = porDia.get(dia)?.length ?? 0;
    const boton = crearBoton(String(Number(dia.slice(8))), () => elegir(dia), "calendario__dia");
    boton.setAttribute("aria-label", `${formatoDia.format(deClave(dia))}, ${cuantas ? contarCitas(cuantas) : "sin citas"}`);
    boton.setAttribute("aria-pressed", "false");
    if (dia === hoy) boton.setAttribute("aria-current", "date");
    if (cuantas) boton.append(crear("span", { class: "calendario__marca", "aria-hidden": "true" }));
    botones.set(dia, boton);
    return crear("td", {}, boton);
  };

  const pintarMes = () => {
    botones.clear();
    nombreMes.textContent = formatoMes.format(deClave(vista.elegido));
    tabla.setAttribute("aria-label", nombreMes.textContent);
    tabla.replaceChildren(
      crear(
        "thead",
        {},
        crear("tr", {}, ...DIAS.map(({ nombre, corto }) => crear("th", { scope: "col", abbr: nombre }, corto))),
      ),
      crear("tbody", {}, ...crearSemanas(vista.elegido).map((semana) => crear("tr", {}, ...semana.map(crearCelda)))),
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
        { class: "calendario__cabecera" },
        crearBotonIcono("anterior", "Mes anterior", () => irAlMes(-1)),
        nombreMes,
        crearBotonIcono("siguiente", "Mes siguiente", () => irAlMes(1)),
      ),
      tabla,
      crearBoton("Ir a hoy", irAHoy, "boton boton--secundario"),
    ),
    detalle,
  ];
}

function crearDia(almacen, dia, citas, recargar) {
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

  return [
    crear("h2", { class: "calendario__titulo" }, formatoDia.format(deClave(dia))),
    citas.length
      ? crear(
          "ul",
          { class: "lista" },
          ...citas.map((cita) =>
            crearCita(cita, [
              crearBotonIcono("editar", `Editar «${cita.titulo}»`, () => editar(cita)),
              crearBotonIcono("borrar", `Borrar «${cita.titulo}»`, () => borrar(cita)),
            ]),
          ),
        )
      : crear("p", {}, "No hay citas este día."),
    anadir,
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

/** Tarjeta con citas para Hoy y Semana. Solo se leen: se cambian en el calendario. */
export function crearTarjetaCitas(titulo, citas, { conDia = false, clase = "tarjeta", fecha = "" } = {}) {
  return crear(
    "section",
    { class: clase },
    crear("h2", {}, titulo),
    crear("ul", { class: "lista" }, ...citas.map((cita) => crearCita(cita, [], conDia))),
    crear("a", { class: "enlace-suelto", href: `#/calendario${fecha && `/${fecha}`}` }, "Ver en el calendario"),
  );
}
