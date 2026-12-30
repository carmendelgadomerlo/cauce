// Renovaciones: lo que caduca, se repite o tiene un plazo.
import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { CATEGORIAS_RENOVACION, COLECCIONES, formatearImporte } from "../modulos/colecciones.js";
import { aClave } from "../plan/fechas.js";
import { estadoDe, mesesDe, ordenarRenovaciones, proximaSinPasar, siguienteDe, totalMensual } from "../plan/renovaciones.js";
import { crearApagado, crearTituloSeccion, crearVolver, formatearFecha, montarPantalla } from "./comunes.js";
import { abrirEditor, abrirVentana, borrarElemento, crearControl } from "./editor.js";
import { abrirExportar, eventoDeRenovacion } from "./exportar.js";
import { intentar, mostrarMensaje } from "./mensajes.js";
import { crearInsignia, ESTADOS, textoRenovacion } from "./plazos.js";
import { crearRenovacion } from "./renovar.js";

// Solo ponen nombre y categoría: los plazos los sabe cada persona, la app no los inventa.
const PLANTILLAS = [
  { nombre: "DNI", categoria: "documentos" },
  { nombre: "Pasaporte", categoria: "documentos" },
  { nombre: "Carné de conducir", categoria: "documentos" },
  { nombre: "ITV", categoria: "coche" },
  { nombre: "Seguro", categoria: "seguros" },
  { nombre: "Matrícula", categoria: "ninos" },
  { nombre: "Suscripción", categoria: "suscripciones" },
];

export function mostrarRenovaciones(contenedor, almacen) {
  let filtro = ""; // Se mantiene al recargar después de guardar o borrar.
  return montarPantalla(contenedor, {
    titulo: "Renovaciones",
    lineas: [crearVolver("#/inicio", "Inicio")],
    clase: "pila",
    cargando: "Cargando tus renovaciones…",
    error: "No he podido cargar tus renovaciones",
    pedir: async () => ({
      activo: (await almacen.cargarMenu()).has("renovaciones"),
      renovaciones: await almacen.listar("renovaciones"),
    }),
    pintar: ({ activo, renovaciones }, { recargar }) => {
      const huecoLista = crear("div", {});
      const pintarLista = () => huecoLista.replaceChildren(...crearListas(almacen, renovaciones, filtro, recargar));
      const elegir = (categoria) => {
        filtro = categoria;
        pintarLista();
      };
      // Si se borra la última de una categoría, el filtro se quita.
      if (!renovaciones.some(({ categoria }) => categoria === filtro)) filtro = "";
      pintarLista();
      return [
        activo ? "" : crearApagado(),
        crearAnadir(almacen, recargar),
        crear(
          "section",
          { class: "tarjeta" },
          crear("h2", {}, "Por fecha"),
          crearFiltro(renovaciones, filtro, elegir),
          huecoLista,
          crearTotal(renovaciones),
        ),
        crearNotas(),
      ];
    },
  });
}

function crearAnadir(almacen, recargar) {
  const anadir = async (inicial) => {
    const cambio = await crearRenovacion(almacen, inicial);
    if (!cambio) return;
    recargar(["anadir-renovacion"]);
    mostrarMensaje(cambio.mensaje, async () => {
      await cambio.deshacer();
      recargar(["anadir-renovacion"]);
    });
  };
  const boton = crearBoton("Añadir renovación", () => anadir({}));
  boton.dataset.foco = "anadir-renovacion";
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Añadir"),
    crear("p", {}, "Empieza de cero o con una plantilla, que solo pone el nombre y la categoría."),
    crear(
      "div",
      { class: "botones" },
      boton,
      ...PLANTILLAS.map((plantilla) => {
        const opcion = crearBoton(plantilla.nombre, () => anadir(plantilla), "boton boton--secundario");
        opcion.setAttribute("aria-label", `Añadir con la plantilla ${plantilla.nombre}`);
        return opcion;
      }),
    ),
  );
}

function crearFiltro(renovaciones, filtro, alElegir) {
  const usadas = CATEGORIAS_RENOVACION.filter(({ id }) => renovaciones.some(({ categoria }) => categoria === id));
  if (usadas.length < 2) return "";
  const selector = crear(
    "select",
    { class: "campo", id: "filtro-categoria" },
    crear("option", { value: "" }, "Todas"),
    ...usadas.map(({ id, nombre }) => crear("option", { value: id }, nombre)),
  );
  selector.value = filtro;
  selector.addEventListener("change", () => alElegir(selector.value));
  return crear("div", { class: "filtro" }, crear("label", { class: "etiqueta", for: "filtro-categoria" }, "Categoría"), selector);
}

function crearListas(almacen, renovaciones, filtro, recargar) {
  const hoy = aClave(new Date());
  const visibles = ordenarRenovaciones(renovaciones.filter(({ categoria }) => !filtro || categoria === filtro), hoy);
  if (!visibles.length) return [crear("p", {}, "Todavía no hay ninguna. Añade la primera y sácatela de la cabeza.")];
  const crearUl = (lista) => crear("ul", { class: "lista" }, ...lista.map((una) => crearElemento(almacen, una, hoy, recargar)));
  const pendientes = visibles.filter(({ hecha }) => !hecha);
  const hechas = visibles.filter(({ hecha }) => hecha);
  return [
    pendientes.length ? crearUl(pendientes) : crear("p", {}, "No queda nada pendiente."),
    ...(hechas.length ? [crear("h3", {}, "Ya hechas"), crearUl(hechas)] : []),
  ];
}

function crearElemento(almacen, renovacion, hoy, recargar) {
  const { id, nombre, nota, historial, hecha } = renovacion;
  const foco = [`hecho-${id}`, "anadir-renovacion"];
  const deshacer = async () => {
    if (await intentar(() => almacen.deshacerRenovacion(id))) recargar(foco);
  };
  const editar = async () => {
    if (await abrirEditor(almacen, "renovaciones", renovacion)) recargar([`editar-${id}`, "anadir-renovacion"]);
  };
  const borrar = async () => {
    if (await borrarElemento(almacen, "renovaciones", renovacion)) recargar(["anadir-renovacion"]);
  };
  const marcar = async () => {
    const elegida = mesesDe(renovacion) ? await pedirSiguiente(renovacion, hoy) : { proxima: null };
    if (!elegida) return;
    if (!(await intentar(() => almacen.renovar(id, elegida.proxima)))) return;
    recargar(foco);
    mostrarMensaje(elegida.proxima ? `Hecho. La siguiente, el ${formatearFecha(elegida.proxima.fecha)}.` : `«${nombre}», hecho.`, deshacer);
  };
  const botonHecho = crearBoton("Ya está hecho", marcar, "boton boton--secundario");
  botonHecho.setAttribute("aria-label", `Ya está hecho: «${nombre}»`);
  botonHecho.dataset.foco = `hecho-${id}`;
  const botonEditar = crearBotonIcono("editar", `Editar «${nombre}»`, editar);
  botonEditar.dataset.foco = `editar-${id}`;

  return crear(
    "li",
    { class: "elemento renovacion" },
    crear(
      "div",
      { class: "elemento__texto" },
      crear("p", {}, crear("strong", {}, nombre), " ", hecha ? "" : crearInsignia(renovacion, hoy)),
      crear("p", { class: "texto-suave" }, hecha ? "Hecha" : `${ESTADOS[estadoDe(renovacion, hoy)]} · ${textoRenovacion(renovacion, hoy)}`),
      crear("p", { class: "texto-suave" }, COLECCIONES.renovaciones.detalle(renovacion)),
      nota ? crear("p", { class: "texto-suave" }, nota) : "",
      historial.length ? crearHistorial(historial, nombre, deshacer) : "",
    ),
    crear(
      "div",
      { class: "elemento__acciones" },
      hecha ? "" : botonHecho,
      hecha ? "" : crearBotonIcono("descargar", `Añadir «${nombre}» al calendario del móvil`, () => abrirExportar(eventoDeRenovacion(renovacion))),
      botonEditar,
      crearBotonIcono("borrar", `Borrar «${nombre}»`, borrar),
    ),
  );
}

function crearHistorial(historial, nombre, deshacer) {
  const boton = crearBoton("Deshacer la última", deshacer, "boton boton--secundario");
  boton.setAttribute("aria-label", `Deshacer la última vez de «${nombre}»`);
  return crear(
    "details",
    { class: "historial" },
    crear("summary", {}, `Historial: ${historial.length} ${historial.length === 1 ? "vez" : "veces"}`),
    crear(
      "ul",
      { class: "historial__lista" },
      ...[...historial].reverse().map(({ fecha, hecha }) => crear("li", {}, `La del ${formatearFecha(fecha)}, hecha el ${formatearFecha(hecha)}`)),
    ),
    boton,
  );
}

/** Propone la siguiente fecha y deja cambiarla. Devuelve { proxima }, o null si se cancela. */
function pedirSiguiente(renovacion, hoy) {
  const propuesta = siguienteDe(renovacion);
  const pasada = (propuesta.fin ?? propuesta.fecha) < hoy;
  const sinPasar = pasada ? proximaSinPasar(renovacion, hoy) : null;
  return abrirVentana(`«${renovacion.nombre}», hecho`, (cerrar) => {
    const hueco = crear("div", { class: "pila" });
    const error = crear("p", { class: "formulario__error", role: "alert" });
    let campos;
    const poner = ({ fecha, fin }) => {
      campos = {
        fecha: crearControl({ id: "fecha", etiqueta: fin ? "Inicio del siguiente plazo" : "Siguiente fecha", tipo: "fecha", obligatorio: true }, fecha),
        fin: fin ? crearControl({ id: "fin", etiqueta: "Fin del siguiente plazo", tipo: "fecha", obligatorio: true }, fin) : null,
      };
      hueco.replaceChildren(campos.fecha.nodo, campos.fin?.nodo ?? "");
    };
    poner(propuesta);
    const saltar = sinPasar
      ? crear(
          "div",
          {},
          crear("p", {}, "La fecha propuesta ya ha pasado."),
          crearBoton(
            `Ir a la próxima: ${formatearFecha(sinPasar.fecha)}`,
            () => {
              poner(sinPasar);
              saltar.remove();
              hueco.querySelector("input").focus();
            },
            "boton boton--secundario",
          ),
        )
      : "";
    const formulario = crear(
      "form",
      { class: "pila" },
      crear("p", {}, `La guardo en el historial. Calculo la siguiente desde la prevista, el ${formatearFecha(renovacion.fecha)}. Cámbiala si hace falta.`),
      hueco,
      saltar,
      error,
      crear(
        "div",
        { class: "botones" },
        crear("button", { class: "boton", type: "submit" }, "Confirmar"),
        crearBoton("No se repite más", () => cerrar({ proxima: null }), "boton boton--secundario"),
        crearBoton("Cancelar", () => cerrar(), "boton boton--secundario"),
      ),
    );
    formulario.addEventListener("submit", (evento) => {
      evento.preventDefault();
      const proxima = { fecha: campos.fecha.leer(), fin: campos.fin?.leer() ?? null };
      if (proxima.fin && proxima.fin < proxima.fecha) {
        error.textContent = "El fin del plazo no puede ser anterior a su inicio.";
        return;
      }
      cerrar({ proxima });
    });
    return formulario;
  });
}

function crearTotal(renovaciones) {
  const total = totalMensual(renovaciones);
  if (!total) return "";
  return crear(
    "p",
    { class: "total" },
    crear("strong", {}, `${formatearImporte(total)} al mes`),
    " entre facturas y suscripciones que se repiten. Lo anual se reparte entre sus meses.",
  );
}

const crearNotas = () =>
  crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Ten en cuenta"),
    crear("p", {}, "Cauce solo puede avisarte mientras está abierta. Para que te avise el móvil, descarga la renovación y ábrela con tu calendario."),
    crear("p", {}, "No guardes aquí números de DNI, tarjetas, pólizas ni contraseñas. Con el nombre y la fecha basta."),
  );

/** Sección de Inicio con las tres próximas. */
export function crearQueNoSeTePase({ renovaciones, fecha }) {
  return crear(
    "section",
    { "aria-labelledby": "titulo-pase" },
    crearTituloSeccion("titulo-pase", "Que no se te pase", { href: "#/renovaciones", texto: "Ver todo" }),
    crear(
      "div",
      { class: "tarjeta" },
      renovaciones.length
        ? crear(
            "ul",
            { class: "lista" },
            ...renovaciones.map((una) =>
              crear(
                "li",
                { class: "elemento" },
                crear(
                  "div",
                  { class: "elemento__texto" },
                  crear("p", {}, crear("strong", {}, una.nombre)),
                  crear("p", { class: "texto-suave" }, textoRenovacion(una, fecha)),
                ),
                crearInsignia(una, fecha),
              ),
            ),
          )
        : crear("p", {}, "Nada pendiente. Apunta aquí lo que caduca y deja de pensar en ello."),
    ),
  );
}
