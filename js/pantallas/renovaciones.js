// Recordatorios: lo que caduca, se repite, tiene un plazo o no se quiere olvidar. En los datos se
// llaman `renovaciones`, como al principio.
import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { ANTELACION_INICIAL, CATEGORIAS_RENOVACION, COLECCIONES, DESDE_CUANDO, formatearImporte } from "../modulos/colecciones.js";
import { aClave, sumarDias } from "../plan/fechas.js";
import { estadoDe, estaPospuesta, ordenarRenovaciones, proximaSinPasar, siguienteDe, totalMensual } from "../plan/renovaciones.js";
import { crearApagado, crearTituloSeccion, crearVolver, formatearFecha, montarPantalla } from "./comunes.js";
import { abrirEditor, abrirVentana, borrarElemento, confirmar, crearControl } from "./editor.js";
import { abrirExportar, eventoDeRenovacion } from "./exportar.js";
import { intentar, mostrarError, mostrarMensaje } from "./mensajes.js";
import { crearInsignia, ESTADOS, textoCuanto, textoRenovacion } from "./plazos.js";
import { crearRenovacion } from "./renovar.js";

// Solo ponen nombre y categoría: los plazos los sabe cada persona, la app no los inventa.
const PLANTILLAS = [
  { nombre: "Carné de conducir", categoria: "documentos" },
  { nombre: "DNI", categoria: "documentos" },
  { nombre: "ITV", categoria: "coche" },
  { nombre: "Seguro", categoria: "seguros" },
  { nombre: "Suscripción", categoria: "suscripciones" },
  { nombre: "Comprar suplementos", categoria: "comprar" },
  { nombre: "Pedir cita", categoria: "cita" },
  { nombre: "Matrícula", categoria: "ninos" },
];

export function mostrarRenovaciones(contenedor, almacen) {
  let filtro = ""; // Se mantiene al recargar después de guardar o borrar.
  return montarPantalla(contenedor, {
    titulo: "Recordatorios",
    lineas: [crearVolver("#/inicio", "Inicio")],
    clase: "pila",
    cargando: "Cargando tus recordatorios…",
    error: "No he podido cargar tus recordatorios",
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
        crear("section", { class: "tarjeta" }, crear("h2", {}, "Añadir"), crearAnadirRapido(almacen, recargar), crear("h3", {}, "Accesos rápidos"), crearAccesos(almacen, recargar)),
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

const FOCO_ANADIR = ["anadir-recordatorio"];

async function anadirConFormulario(almacen, inicial, recargar) {
  const cambio = await crearRenovacion(almacen, inicial);
  if (!cambio) return;
  recargar(FOCO_ANADIR);
  mostrarMensaje(cambio.mensaje, async () => {
    await cambio.deshacer();
    recargar(FOCO_ANADIR);
  });
}

/** Una línea: qué y, si se sabe, cuándo y desde cuándo sale en Inicio. Lo demás está en «Más opciones». */
function crearAnadirRapido(almacen, recargar) {
  const que = crear("input", { class: "campo", type: "text", id: "recordatorio-que", maxlength: 120, autocomplete: "off", required: "", "data-foco": FOCO_ANADIR[0] });
  const cuando = crear("input", { class: "campo", type: "date", id: "recordatorio-cuando" });
  const desde = crear("select", { class: "campo", id: "recordatorio-desde" }, ...DESDE_CUANDO.map(({ id, nombre }) => crear("option", { value: id }, nombre)));
  desde.value = ANTELACION_INICIAL;
  const formulario = crear(
    "form",
    { class: "rapido" },
    crear("div", { class: "rapido__que" }, crear("label", { class: "etiqueta", for: "recordatorio-que" }, "Qué"), que),
    crear("div", {}, crear("label", { class: "etiqueta", for: "recordatorio-cuando" }, "Cuándo (opcional)"), cuando),
    crear("div", {}, crear("label", { class: "etiqueta", for: "recordatorio-desde" }, "Que me salga en Inicio"), desde),
    crear("button", { class: "boton", type: "submit" }, "Añadir"),
    crearBoton("Más opciones", () => anadirConFormulario(almacen, { nombre: que.value, fecha: cuando.value, antelacion: desde.value }, recargar), "boton-texto"),
  );
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (!que.value.trim()) return;
    let id;
    try {
      id = await almacen.guardar("renovaciones", { nombre: que.value, categoria: "otros", fecha: cuando.value, fin: "", repeticion: "no", anios: 0, antelacion: desde.value, importe: 0, nota: "" });
    } catch (fallo) {
      mostrarError(`No he podido añadirlo. ${fallo.message}`);
      return;
    }
    recargar(FOCO_ANADIR);
    mostrarMensaje(cuando.value ? "Recordatorio añadido." : "Añadido. Queda pendiente de poner fecha.", async () => {
      await almacen.borrar("renovaciones", id);
      recargar(FOCO_ANADIR);
    });
  });
  return formulario;
}

/** Solo ponen el nombre y la categoría. */
const crearAccesos = (almacen, recargar) =>
  crear("div", { class: "botones" }, ...PLANTILLAS.map((plantilla) => crearBoton(plantilla.nombre, () => anadirConFormulario(almacen, plantilla, recargar), "opcion")));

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
  if (!visibles.length) return [crear("p", {}, "Todavía no hay ninguno. Añade el primero y sácatelo de la cabeza.")];
  const crearUl = (lista) => crear("ul", { class: "lista" }, ...lista.map((una) => crearElemento(almacen, una, hoy, recargar)));
  const pendientes = visibles.filter(({ hecha, fecha }) => !hecha && fecha);
  const sinFecha = visibles.filter(({ hecha, fecha }) => !hecha && !fecha);
  const hechas = visibles.filter(({ hecha }) => hecha);
  return [
    pendientes.length ? crearUl(pendientes) : crear("p", {}, "No queda nada con fecha."),
    ...(sinFecha.length ? [crear("h3", {}, "Pendiente de poner fecha"), crearUl(sinFecha)] : []),
    ...(hechas.length ? [crear("h3", {}, "Ya hechos"), crearUl(hechas)] : []),
  ];
}

function crearElemento(almacen, renovacion, hoy, recargar) {
  const { id, nombre, nota, historial, hecha, fecha, pospuesto } = renovacion;
  const foco = [`hecho-${id}`, ...FOCO_ANADIR];
  const deshacer = async () => {
    if (await intentar(() => almacen.deshacerRenovacion(id))) recargar(foco);
  };
  const editar = async () => {
    if (await abrirEditor(almacen, "renovaciones", renovacion)) recargar([`editar-${id}`, ...FOCO_ANADIR]);
  };
  const borrar = async () => {
    if (await borrarElemento(almacen, "renovaciones", renovacion)) recargar(FOCO_ANADIR);
  };
  const botonEditar = crearBotonIcono("editar", `Editar «${nombre}»`, editar);
  botonEditar.dataset.foco = `editar-${id}`;

  return crear(
    "li",
    { class: "elemento renovacion" },
    crear(
      "div",
      { class: "elemento__texto" },
      crear("p", {}, crear("strong", {}, nombre), " ", hecha ? "" : crearInsignia(renovacion, hoy)),
      crear("p", { class: "texto-suave" }, hecha ? "Hecho" : `${ESTADOS[estadoDe(renovacion, hoy)]} · ${textoRenovacion(renovacion, hoy)}`),
      crear("p", { class: "texto-suave" }, COLECCIONES.renovaciones.detalle(renovacion)),
      nota ? crear("p", { class: "texto-suave" }, nota) : "",
      estaPospuesta(renovacion, hoy) ? crear("p", { class: "texto-suave" }, `En Inicio, a partir del ${formatearFecha(pospuesto)}`) : "",
      historial.length ? crearHistorial(historial, nombre, deshacer) : "",
    ),
    crear(
      "div",
      { class: "elemento__acciones" },
      hecha ? "" : crearHecho(almacen, renovacion, hoy, recargar),
      hecha || !fecha ? "" : crearBotonIcono("descargar", `Añadir «${nombre}» al calendario del móvil`, () => abrirExportar(eventoDeRenovacion(renovacion))),
      botonEditar,
      crearBotonIcono("borrar", `Borrar «${nombre}»`, borrar),
    ),
  );
}

/** Lo da por hecho. Si se repite, pregunta la siguiente fecha. Devuelve si se ha hecho o se ha cancelado. */
async function marcarHecho(almacen, renovacion, hoy, recargar) {
  const { id, nombre, categoria, suplementoId } = renovacion;
  const foco = [`hecho-${id}`, ...FOCO_ANADIR];
  const elegida = siguienteDe(renovacion) ? await pedirSiguiente(renovacion, hoy) : { proxima: null };
  if (!elegida || !(await intentar(() => almacen.renovar(id, elegida.proxima)))) return false;
  await recargar(foco);
  const tomas = suplementoId ? await pedirTomas(almacen, suplementoId) : 0;
  if (tomas) recargar(foco);
  mostrarMensaje(elegida.proxima ? `Hecho. El siguiente, el ${formatearFecha(elegida.proxima.fecha)}.` : `«${nombre}», hecho.`, async () => {
    // En este orden: así no se crea otro recordatorio del mismo bote.
    await almacen.deshacerRenovacion(id);
    if (tomas) await almacen.reponerSuplemento(suplementoId, -tomas);
    recargar(foco);
  });
  if (categoria === "cita") ofrecerCita(almacen, renovacion, recargar);
  return true;
}

function crearHecho(almacen, renovacion, hoy, recargar) {
  const boton = crearBoton("Hecho", () => marcarHecho(almacen, renovacion, hoy, recargar), "boton boton--secundario");
  boton.setAttribute("aria-label", `Hecho: «${renovacion.nombre}»`);
  boton.dataset.foco = `hecho-${renovacion.id}`;
  return boton;
}

/** Fila de «Cuando puedas» para uno que ya toca, con su tick y «Más tarde». */
export function crearRecordatorioDeHoy(almacen, renovacion, hoy, recargar) {
  const { id, nombre } = renovacion;
  const casilla = crear("input", { class: "tarea__casilla", type: "checkbox", "data-foco": `hecho-${id}` });
  casilla.addEventListener("change", async () => {
    casilla.disabled = true; // Mientras pregunta la siguiente fecha.
    if (await marcarHecho(almacen, renovacion, hoy, recargar)) return;
    casilla.disabled = false;
    casilla.checked = false;
    casilla.focus();
  });
  return crear(
    "li",
    { class: "tarea-fila" },
    crear(
      "label",
      { class: "tarea" },
      casilla,
      crear("span", { class: "tarea__texto" }, `${nombre} · ${textoCuanto(renovacion, hoy)} `, crear("span", { class: "tarea__detalle" }, `Recordatorio · ${textoRenovacion(renovacion, hoy)}`)),
    ),
    crearMasTarde(almacen, renovacion, hoy, recargar),
  );
}

/** Después de pedir una cita, ofrece apuntarla en el calendario. */
async function ofrecerCita(almacen, { nombre }, recargar) {
  if (!(await confirmar("¿Apunto la cita en el calendario?", "Si ya sabes el día y la hora, la creo ahora.", "Crear la cita"))) return;
  const titulo = nombre.replace(/^pedir cita\s*/i, "") || "Cita";
  const guardada = await abrirEditor(almacen, "citas", { titulo: titulo[0].toUpperCase() + titulo.slice(1) }, { titulo: "Crear la cita", guardar: (cita) => almacen.anadirCita(cita) });
  if (!guardada) return;
  window.dispatchEvent(new Event("cauce:modulos")); // Puede haberse encendido el calendario.
  recargar(FOCO_ANADIR);
}

/** Tras comprar un suplemento, pregunta cuántas tomas trae. Devuelve las que se han sumado. */
function pedirTomas(almacen, id) {
  return abrirVentana("¿Cuántas tomas trae el bote nuevo?", (cerrar) => {
    const campo = crearControl({ id: "tomas", etiqueta: "Tomas", tipo: "entero", obligatorio: true, maximo: 5000 }, 0);
    const formulario = crear(
      "form",
      { class: "pila" },
      crear("p", {}, "Las sumo a las que quedaban, para avisarte la próxima vez."),
      campo.nodo,
      crear("div", { class: "botones" }, crear("button", { class: "boton", type: "submit" }, "Guardar"), crearBoton("Ahora no", () => cerrar(0), "boton boton--secundario")),
    );
    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const tomas = campo.leer();
      if (tomas && (await intentar(() => almacen.reponerSuplemento(id, tomas)))) cerrar(tomas);
    });
    return formulario;
  });
}

/** «Recuérdamelo más tarde»: no sale en Inicio hasta ese día. Su fecha no cambia. */
function crearMasTarde(almacen, { id, nombre, pospuesto = null }, hoy, recargar) {
  const boton = crearBoton("Más tarde", async () => {
    const dia = await abrirVentana("Recuérdamelo más tarde", (cerrar) => {
      const campo = crearControl({ id: "dia", etiqueta: "Otro día", tipo: "fecha", obligatorio: true, sinInicial: true });
      campo.nodo.querySelector("input").setAttribute("min", sumarDias(hoy, 1));
      const formulario = crear(
        "form",
        { class: "pila" },
        crear("p", {}, `«${nombre}» saldrá de Inicio hasta entonces. Su fecha no cambia.`),
        crear("div", { class: "botones" }, crearBoton("Mañana", () => cerrar(sumarDias(hoy, 1))), crearBoton("En una semana", () => cerrar(sumarDias(hoy, 7)))),
        campo.nodo,
        crear("div", { class: "botones" }, crear("button", { class: "boton boton--secundario", type: "submit" }, "Elegir ese día"), crearBoton("Cancelar", () => cerrar(), "boton boton--secundario")),
      );
      formulario.addEventListener("submit", (evento) => {
        evento.preventDefault();
        cerrar(campo.leer());
      });
      return formulario;
    });
    if (!dia || !(await intentar(() => almacen.posponer(id, dia)))) return;
    recargar(FOCO_ANADIR);
    mostrarMensaje(`Vuelve a salir el ${formatearFecha(dia)}.`, async () => {
      await almacen.posponer(id, pospuesto > hoy ? pospuesto : null);
      recargar([`tarde-${id}`]);
    });
  }, "boton-texto");
  boton.setAttribute("aria-label", `Recuérdamelo más tarde: «${nombre}»`);
  boton.dataset.foco = `tarde-${id}`;
  return boton;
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
      ...[...historial].reverse().map(({ fecha, hecha }) => crear("li", {}, fecha ? `El del ${formatearFecha(fecha)}, hecho el ${formatearFecha(hecha)}` : `Hecho el ${formatearFecha(hecha)}`)),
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
    crear("p", {}, "Cauce no manda mensajes ni avisos: cuando se acerca la fecha, el recordatorio sale en «Cuando puedas», en Inicio, y sigue ahí hasta que lo marcas. Si quieres que te avise el móvil, descárgalo y ábrelo con tu calendario."),
    crear("p", {}, "No guardes aquí números de DNI, tarjetas, pólizas ni contraseñas. Con el nombre y la fecha basta."),
  );

/** Sección de Inicio: apuntar algo rápido y los próximos. Los que ya tocan están en «Cuando puedas». */
export function crearParaNoPensarlo(almacen, { recordatorios: { hoy, proximos, faltan }, sinFecha, fecha }, recargar) {
  const nada = hoy.length ? "Lo que ya toca está en «Cuando puedas»." : "Nada pendiente. Apunta aquí lo que no quieras olvidar y deja de pensar en ello.";
  const crearEnlace = (texto) => crear("p", {}, crear("a", { class: "enlace-suelto", href: "#/recordatorios" }, texto));
  return crear(
    "section",
    { "aria-labelledby": "titulo-cabeza" },
    crearTituloSeccion("titulo-cabeza", "Para no tenerlo en la cabeza", { href: "#/recordatorios", texto: "Ver todo" }),
    crear(
      "div",
      { class: "tarjeta" },
      proximos.length ? crear("ul", { class: "lista" }, ...proximos.map((una) => crearProxima(almacen, una, fecha, recargar))) : crear("p", {}, nada),
      faltan ? crearEnlace(faltan === 1 ? "Ver el que falta" : `Ver los ${faltan} que faltan`) : "",
      sinFecha ? crearEnlace(`${sinFecha} ${sinFecha === 1 ? "pendiente" : "pendientes"} de poner fecha`) : "",
      crearAnadirRapido(almacen, recargar),
      crear("details", { class: "historial" }, crear("summary", {}, "Accesos rápidos"), crearAccesos(almacen, recargar)),
    ),
  );
}

function crearProxima(almacen, renovacion, hoy, recargar) {
  return crear(
    "li",
    { class: "elemento renovacion" },
    crear(
      "div",
      { class: "elemento__texto" },
      crear("p", {}, crear("strong", {}, renovacion.nombre), " ", crearInsignia(renovacion, hoy)),
      crear("p", { class: "texto-suave" }, textoRenovacion(renovacion, hoy)),
    ),
    crearHecho(almacen, renovacion, hoy, recargar),
  );
}
