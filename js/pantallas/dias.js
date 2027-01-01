// «Tus días»: un cuadradito por día, coloreado con lo que se hizo. Sin rachas, porcentajes ni comparaciones.
import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { DIAS } from "../modulos/colecciones.js";
import { ANIMOS, esEditable, semanasEntre, ultimoMedioAnio } from "../plan/animo.js";
import { formatearDuracion } from "../plan/duracion.js";
import { aClave, deClave, sumarDias } from "../plan/fechas.js";
import { crearTituloSeccion } from "./comunes.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

const formatoDia = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const formatoMes = new Intl.DateTimeFormat("es-ES", { month: "short" });
// Cuánto se mueve la selección con cada flecha: una columna es una semana.
const PASOS = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };

const SIN_COLOR = "Sin nada apuntado";
const nombreDe = (valor) => ANIMOS.find(({ id }) => id === valor)?.nombre ?? SIN_COLOR;

const formatoLista = new Intl.ListFormat("es-ES");
const contar = (uno, varios) => (cuantos) => `${cuantos} ${cuantos === 1 ? uno : varios}`;
// Cómo se cuenta lo hecho en cada módulo.
const TEXTOS = {
  deporte: () => "deporte",
  plan: contar("tarea", "tareas"),
  vision: (minutos) => `${formatearDuracion(minutos)} de objetivos`,
  proyectos: (minutos) => `${formatearDuracion(minutos)} de proyectos`,
  suplementos: contar("toma", "tomas"),
  skincare: contar("paso de skincare", "pasos de skincare"),
  agua: contar("vaso", "vasos"),
  libros: contar("página", "páginas"),
  renovaciones: contar("recordatorio", "recordatorios"),
};
/** «Deporte, 2 tareas y 6 vasos». Solo lo hecho: lo que faltó no se dice. */
function textoHecho({ partes } = { partes: [] }) {
  const hechas = partes.filter(({ hecho }) => hecho > 0).map(({ modulo, hecho }) => TEXTOS[modulo](hecho));
  const texto = formatoLista.format(hechas);
  return texto && texto[0].toUpperCase() + texto.slice(1);
}

/** Sección de Inicio: los últimos seis meses. */
export function crearTusDias(almacen, { dias, modulos }, recargar) {
  const enlace = modulos.has("estadisticas") ? { href: "#/estadisticas", texto: "Ver el año" } : null;
  return crear(
    "section",
    { "aria-labelledby": "titulo-tus-dias" },
    crearTituloSeccion("titulo-tus-dias", "Tus días", enlace),
    crear("div", { class: "tarjeta" }, ...crearDias(almacen, dias, ultimoMedioAnio(aClave(new Date())), recargar)),
  );
}

/** Tarjeta de Estadísticas: un año entero, con cambio de año. */
export function crearAnio(almacen, dias, recargar) {
  const hoy = aClave(new Date());
  const actual = Number(hoy.slice(0, 4));
  const primero = Math.min(actual, ...Object.keys(dias).map((clave) => Number(clave.slice(0, 4))));
  let anio = actual;
  const nombre = crear("h3", { class: "anio__nombre", "aria-live": "polite" });
  const hueco = crear("div", { class: "pila" });
  const mover = (paso) => {
    anio += paso;
    pintar();
    // Si la flecha se ha quedado sin años, el foco pasa a la otra.
    if (document.activeElement === document.body || document.activeElement.disabled) (paso < 0 ? siguiente : anterior).focus();
  };
  const anterior = crearBotonIcono("anterior", "Año anterior", () => mover(-1));
  const siguiente = crearBotonIcono("siguiente", "Año siguiente", () => mover(1));
  const pintar = () => {
    nombre.textContent = anio;
    anterior.disabled = anio <= primero;
    siguiente.disabled = anio >= actual;
    const hasta = anio === actual ? hoy : `${anio}-12-31`;
    hueco.replaceChildren(...crearDias(almacen, dias, semanasEntre(`${anio}-01-01`, `${anio}-12-31`), recargar, { hasta, conDias: true }));
  };
  pintar();
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Tus días"),
    crear("div", { class: "anio" }, anterior, nombre, siguiente),
    hueco,
  );
}

/** Cuadrícula, leyenda y detalle del día elegido. `dias`: lo que devuelve `cargarDias`. */
function crearDias(almacen, dias, semanas, recargar, { hasta = aClave(new Date()), conDias = false } = {}) {
  const hoy = aClave(new Date());
  const celdas = new Map();
  const primero = semanas.flat().find(Boolean);
  let elegido = hasta;

  const crearCelda = (dia) => {
    if (!dia) return crear("span", { role: "gridcell" });
    const celda = crear("button", { class: "dia-celda", type: "button", role: "gridcell", tabindex: "-1" });
    if (dia > hasta) {
      celda.disabled = true;
      celda.setAttribute("aria-label", formatoDia.format(deClave(dia)));
      return celda;
    }
    celda.addEventListener("click", () => elegir(dia));
    celdas.set(dia, celda);
    pintarCelda(dia);
    return celda;
  };
  function pintarCelda(dia) {
    const celda = celdas.get(dia);
    const color = dias[dia]?.color;
    celda.dataset.animo = color ?? "";
    celda.setAttribute("aria-label", `${formatoDia.format(deClave(dia))}: ${nombreDe(color)}`);
    if (dia === hoy) celda.setAttribute("aria-current", "date");
  }

  const rejilla = crear("div", { class: conDias ? "dias dias--anio" : "dias", role: "grid", "aria-label": "Tus días" });
  rejilla.style.setProperty("--semanas", semanas.length);
  const meses = crear("div", { class: "dias__fila", role: "presentation", "aria-hidden": "true" });
  semanas.forEach((semana, indice) => {
    const primeroDeMes = semana.find((dia) => dia?.endsWith("-01"));
    if (!primeroDeMes) return;
    const etiqueta = crear("span", { class: "dias__mes" }, formatoMes.format(deClave(primeroDeMes)));
    // En las últimas semanas el nombre no cabe hacia la derecha: se pega al borde.
    if (indice > semanas.length - 4) etiqueta.classList.add("dias__mes--final");
    else etiqueta.style.gridColumnStart = indice + (conDias ? 2 : 1);
    meses.append(etiqueta);
  });
  rejilla.append(meses);
  DIAS.forEach(({ nombre, corto }, indice) => {
    const cabecera = conDias ? crear("span", { class: "dias__dia", role: "rowheader", "aria-label": nombre }, indice % 2 ? "" : corto) : "";
    const fila = crear("div", { class: "dias__fila", role: "row" }, cabecera, ...semanas.map((semana) => crearCelda(semana[indice])));
    // Cada fila en su sitio, aunque le falte la cabecera.
    for (const celda of fila.children) celda.style.gridRowStart = indice + 2;
    rejilla.append(fila);
  });
  rejilla.addEventListener("keydown", (evento) => {
    const paso = PASOS[evento.key];
    if (!paso) return;
    evento.preventDefault();
    elegir(sumarDias(elegido, paso), true);
  });

  const texto = crear("p", { class: "dias__texto", "aria-live": "polite" });
  const cambiar = crear("div", {});
  const anterior = crearBotonIcono("anterior", "Día anterior", () => elegir(sumarDias(elegido, -1)));
  const siguiente = crearBotonIcono("siguiente", "Día siguiente", () => elegir(sumarDias(elegido, 1)));

  function elegir(dia, conFoco = false) {
    if (!celdas.has(dia)) return;
    const antes = celdas.get(elegido);
    antes.tabIndex = -1;
    antes.setAttribute("aria-selected", "false");
    elegido = dia;
    const celda = celdas.get(dia);
    // Solo se para una vez con el tabulador; dentro se va con las flechas.
    celda.tabIndex = 0;
    celda.setAttribute("aria-selected", "true");
    if (conFoco) celda.focus();
    if (conDias && rejilla.isConnected) celda.scrollIntoView({ block: "nearest", inline: "nearest" });
    anterior.disabled = dia === primero;
    siguiente.disabled = dia === hasta;
    pintarDetalle();
  }

  function pintarDetalle() {
    const suyo = dias[elegido];
    texto.replaceChildren(crear("strong", {}, formatoDia.format(deClave(elegido))), crear("br"), textoHecho(suyo) || nombreDe(suyo?.color));
    if (suyo?.elegido) texto.append(crear("br"), crear("span", { class: "texto-suave" }, `Color elegido por ti: ${nombreDe(suyo.elegido).toLowerCase()}`));
    cambiar.replaceChildren(...(esEditable(elegido, hoy) ? [crearCambio(suyo?.elegido ?? null)] : []));
  }

  /** El color sale solo. Quien quiera puede poner otro, sin que nadie se lo pregunte. */
  function crearCambio(actual) {
    const crearOpcion = (id, nombre) => {
      const boton = crearBoton(nombre, () => ponerColor(id), "animo");
      if (id) boton.prepend(crear("span", { class: "dia-celda", "data-animo": id, "aria-hidden": "true" }));
      if (id) boton.setAttribute("aria-pressed", String(actual === id));
      return boton;
    };
    return crear(
      "details",
      { class: "historial" },
      crear("summary", {}, "Cambiar el color de este día"),
      crear("div", { class: "botones", role: "group", "aria-label": "Color del día" }, ...ANIMOS.map(({ id, nombre }) => crearOpcion(id, nombre)), actual ? crearOpcion(null, "Volver al automático") : ""),
    );
  }

  async function ponerColor(valor) {
    const dia = elegido;
    const antes = dias[dia]?.elegido ?? null;
    if (antes === valor) return;
    const guardar = async (nuevo) => {
      await almacen.guardarAnimo(dia, nuevo);
      const nuevos = await almacen.cargarDias();
      if (!rejilla.isConnected) return recargar();
      if (nuevos[dia]) dias[dia] = nuevos[dia];
      else delete dias[dia];
      pintarCelda(dia);
      if (dia === elegido) pintarDetalle();
    };
    if (!(await intentar(() => guardar(valor)))) return;
    // El detalle se ha vuelto a pintar: sigue abierto y con el foco en lo elegido.
    const detalle = cambiar.querySelector("details");
    if (detalle) detalle.open = true;
    (cambiar.querySelector('[aria-pressed="true"]') ?? cambiar.querySelector("button") ?? celdas.get(dia)).focus();
    mostrarMensaje(valor ? `${nombreDe(valor)}. Guardado.` : "Vuelve a salir solo.", () => guardar(antes));
  }

  elegir(elegido);
  const crearClave = (id, nombre) => crear("li", {}, crear("span", { class: "dia-celda", "data-animo": id, "aria-hidden": "true" }), nombre);
  const envoltorio = crear("div", { class: "dias__caja" }, rejilla);
  // El año empieza enseñando el final, que es lo reciente.
  if (conDias) requestAnimationFrame(() => envoltorio.scrollTo(hasta === hoy ? envoltorio.scrollWidth : 0, 0));
  return [
    envoltorio,
    crear("ul", { class: "leyenda" }, ...ANIMOS.map(({ id, nombre }) => crearClave(id, nombre)), crearClave("", SIN_COLOR)),
    crear("div", { class: "dias__detalle" }, anterior, texto, siguiente),
    cambiar,
  ];
}
