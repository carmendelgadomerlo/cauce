// «Tus días»: un cuadradito por día, con lo que ha respondido la persona. Sin rachas ni porcentajes.
import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { DIAS } from "../modulos/colecciones.js";
import { ANIMOS, esEditable, semanasEntre, tocaPreguntar, ultimoMedioAnio } from "../plan/animo.js";
import { aClave, deClave, sumarDias } from "../plan/fechas.js";
import { crearTituloSeccion } from "./comunes.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

const formatoDia = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const formatoMes = new Intl.DateTimeFormat("es-ES", { month: "short" });
// Cuánto se mueve la selección con cada flecha: una columna es una semana.
const PASOS = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };

const nombreDe = (valor) => ANIMOS.find(({ id }) => id === valor)?.nombre ?? "Sin contestar";

/** Sección de Inicio: los últimos seis meses. */
export function crearTusDias(almacen, { animo, modulos }) {
  const enlace = modulos.has("estadisticas") ? { href: "#/estadisticas", texto: "Ver el año" } : null;
  return crear(
    "section",
    { "aria-labelledby": "titulo-tus-dias" },
    crearTituloSeccion("titulo-tus-dias", "Tus días", enlace),
    crear("div", { class: "tarjeta" }, ...crearDias(almacen, animo, ultimoMedioAnio(aClave(new Date())))),
  );
}

/** Tarjeta de Estadísticas: un año entero, con cambio de año. */
export function crearAnio(almacen, animo) {
  const hoy = aClave(new Date());
  const actual = Number(hoy.slice(0, 4));
  const primero = Math.min(actual, ...Object.keys(animo).map((clave) => Number(clave.slice(0, 4))));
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
    hueco.replaceChildren(...crearDias(almacen, animo, semanasEntre(`${anio}-01-01`, `${anio}-12-31`), { hasta, conDias: true }));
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

/** Cuadrícula, leyenda y detalle del día elegido. `animo` se va actualizando con lo que se responde. */
function crearDias(almacen, animo, semanas, { hasta = aClave(new Date()), conDias = false } = {}) {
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
    celda.dataset.animo = animo[dia] ?? "";
    celda.setAttribute("aria-label", `${formatoDia.format(deClave(dia))}: ${nombreDe(animo[dia])}`);
    if (dia === hoy) celda.setAttribute("aria-current", "date");
  }

  const rejilla = crear("div", { class: conDias ? "dias dias--anio" : "dias", role: "grid", "aria-label": "Tus días" });
  rejilla.style.setProperty("--semanas", semanas.length);
  const meses = crear("div", { class: "dias__fila", role: "presentation", "aria-hidden": "true" });
  semanas.forEach((semana, indice) => {
    const primeroDeMes = semana.find((dia) => dia?.endsWith("-01"));
    if (!primeroDeMes) return;
    const etiqueta = crear("span", { class: "dias__mes" }, formatoMes.format(deClave(primeroDeMes)));
    etiqueta.style.gridColumnStart = indice + (conDias ? 2 : 1);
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
  const respuestas = crear("div", {});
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
    const valor = animo[elegido];
    texto.replaceChildren(crear("strong", {}, formatoDia.format(deClave(elegido))), crear("br"), nombreDe(valor));
    const antesDeHora = elegido === hoy && !valor && !tocaPreguntar(new Date());
    if (antesDeHora) respuestas.replaceChildren(crear("p", { class: "texto-suave" }, "Desde las 18:00 podrás decir cómo ha ido hoy."));
    else if (esEditable(elegido, hoy)) respuestas.replaceChildren(crearPregunta(valor));
    else respuestas.replaceChildren();
  }

  function crearPregunta(valor) {
    const crearOpcion = (id, nombre) => {
      const boton = crearBoton(nombre, () => responder(id), "animo");
      if (id) boton.prepend(crear("span", { class: "dia-celda", "data-animo": id, "aria-hidden": "true" }));
      if (id) boton.setAttribute("aria-pressed", String(valor === id));
      return boton;
    };
    return crear(
      "div",
      { role: "group", "aria-label": "¿Cómo ha ido el día?" },
      crear("p", {}, elegido === hoy ? "¿Cómo ha ido el día?" : "¿Cómo fue ese día?"),
      crear("div", { class: "botones" }, ...ANIMOS.map(({ id, nombre }) => crearOpcion(id, nombre)), valor ? crearOpcion(null, "Quitar") : ""),
    );
  }

  async function responder(valor) {
    const dia = elegido;
    const antes = animo[dia] ?? null;
    if (antes === valor || !(await intentar(() => almacen.guardarAnimo(dia, valor)))) return;
    const poner = (nuevo) => {
      if (nuevo) animo[dia] = nuevo;
      else delete animo[dia];
      pintarCelda(dia);
      if (dia === elegido) pintarDetalle();
    };
    poner(valor);
    // Los botones se han vuelto a pintar: el foco sigue en la respuesta elegida.
    (respuestas.querySelector('[aria-pressed="true"]') ?? respuestas.querySelector("button") ?? celdas.get(dia)).focus();
    mostrarMensaje(valor ? `${nombreDe(valor)}. Guardado.` : "Respuesta quitada.", async () => {
      await almacen.guardarAnimo(dia, antes);
      if (rejilla.isConnected) poner(antes);
      else window.dispatchEvent(new Event("cauce:datos"));
    });
  }

  elegir(elegido);
  const crearClave = (id, nombre) => crear("li", {}, crear("span", { class: "dia-celda", "data-animo": id, "aria-hidden": "true" }), nombre);
  const envoltorio = crear("div", { class: "dias__caja" }, rejilla);
  // El año empieza enseñando el final, que es lo reciente.
  if (conDias) requestAnimationFrame(() => envoltorio.scrollTo(hasta === hoy ? envoltorio.scrollWidth : 0, 0));
  return [
    envoltorio,
    crear("ul", { class: "leyenda" }, ...ANIMOS.map(({ id, nombre }) => crearClave(id, nombre)), crearClave("", "Sin contestar")),
    crear("div", { class: "dias__detalle" }, anterior, texto, siguiente),
    respuestas,
  ];
}
