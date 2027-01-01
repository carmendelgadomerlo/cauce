// Inicio: todo de un vistazo. Cada sección aparece solo si su módulo está activo.
import { crear, crearBoton } from "../dom.js";
import { buscarModulo } from "../modulos/catalogo.js";
import { saludar } from "../plan/saludo.js";
import { crearCabecera, crearTituloSeccion, montarPantalla } from "./comunes.js";
import { crearTusDias } from "./dias.js";
import { crearTuEstanteria } from "./libros.js";
import { crearTusGuardados } from "./guardados.js";
import { intentar } from "./mensajes.js";
import { crearTuMontana } from "./montana.js";
import { crearParaNoPensarlo } from "./renovaciones.js";
import { crearTuTablero } from "./tablero.js";
import { crearTarjetas } from "./tarjetas.js";
import { crearTuDia } from "./tu-dia.js";

const formatoFecha = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" });

export function mostrarInicio(contenedor, almacen) {
  const frase = crear("blockquote", { class: "frase", hidden: "" });
  // Al girar el móvil o ensanchar la ventana, una frase puede pasar a caber entera, o al revés.
  if (globalThis.ResizeObserver) new ResizeObserver(() => ajustarFrase(frase)).observe(frase);
  const vista = {}; // Lo que se abre en las tarjetas; ver crearTarjetas.
  return montarPantalla(contenedor, {
    titulo: saludar(new Date(), ""),
    lineas: [frase, crear("p", { class: "cabecera__dato" }, formatoFecha.format(new Date()))],
    cabecera: (h1, lineas) => crearCabecera(h1, lineas, "cabecera--inicio"),
    clase: "inicio",
    cargando: "Cargando tu día…",
    error: "No he podido cargar tu día",
    pedir: () => almacen.cargarDia(),
    pintar: (dia, pantalla) => {
      const saludo = saludar(new Date(), dia.nombre);
      pantalla.titulo.textContent = saludo;
      pantalla.titulo.style.setProperty("--letras", saludo.length); // Un nombre largo reduce la letra.
      pintarFrase(frase, dia.frase);
      const parejas = [
        dia.tablero ? crearTuTablero(almacen, dia, pantalla.recargar) : null,
        dia.montana ? crearTuMontana(dia) : null,
        dia.guardados ? crearTusGuardados(almacen, dia, pantalla.recargar) : null,
        dia.modulos.has("dias") ? crearTusDias(almacen, dia, pantalla.recargar) : null,
        dia.modulos.has("libros") ? crearTuEstanteria(almacen, dia, pantalla.recargar) : null,
      ].filter(Boolean);
      return [
        crearNovedades(almacen, dia, pantalla.recargar),
        crearDeUnVistazo(almacen, dia, vista, pantalla.recargar),
        crearTuDia(almacen, dia, pantalla.recargar),
        dia.modulos.has("renovaciones") ? crearParaNoPensarlo(almacen, dia, pantalla.recargar) : "",
        parejas.length ? crear("div", { class: "parejas" }, ...parejas) : "",
      ];
    },
  });
}

function pintarFrase(nodo, frase) {
  nodo.hidden = !frase;
  nodo.replaceChildren(...(frase ? [crear("span", { class: "frase__texto" }, frase.texto), frase.autor ? crear("cite", {}, frase.autor) : ""] : []));
  if (frase?.obra) nodo.lastChild.append(", ", crear("em", {}, frase.obra));
  requestAnimationFrame(() => ajustarFrase(nodo));
}

/** La frase ocupa dos líneas como mucho. Solo si no cabe se convierte en un botón que la abre entera. */
function ajustarFrase(nodo) {
  const texto = nodo.querySelector(".frase__texto");
  if (!texto || texto.getAttribute("aria-expanded") === "true") return;
  const cabe = !(texto.scrollHeight > texto.clientHeight + 1);
  if (cabe === (texto.tagName !== "BUTTON")) return;
  const nuevo = crear(cabe ? "span" : "button", cabe ? { class: "frase__texto" } : { class: "frase__texto", type: "button", "aria-expanded": "false" }, texto.textContent);
  nuevo.addEventListener("click", () => {
    if (!cabe) nuevo.setAttribute("aria-expanded", String(nuevo.getAttribute("aria-expanded") !== "true"));
  });
  texto.replaceWith(nuevo);
}

const formatoLista = new Intl.ListFormat("es-ES");

/** Aviso de los módulos que se han encendido al actualizar. Sale hasta que se cierra. */
function crearNovedades(almacen, { novedades }, recargar) {
  if (!novedades.length) return "";
  const nombres = novedades.map((id) => `«${buscarModulo(id).nombre}»`);
  return crear(
    "section",
    { class: "aviso", "aria-labelledby": "titulo-novedades" },
    crear(
      "div",
      { class: "aviso__texto" },
      crear("h2", { class: "aviso__titulo", id: "titulo-novedades" }, novedades.length === 1 ? "Hay un apartado nuevo" : "Hay apartados nuevos"),
      crear("p", {}, `He activado ${formatoLista.format(nombres)}. Si no te sirven, apágalos en `, crear("a", { href: "#/modulos" }, "Mis módulos"), "."),
    ),
    crearBoton("Entendido", async () => {
      if (await intentar(() => almacen.aceptarNovedades())) recargar();
    }, "boton boton--secundario"),
  );
}

function crearDeUnVistazo(almacen, dia, vista, recargar) {
  return crear(
    "section",
    { "aria-labelledby": "titulo-vistazo" },
    crearTituloSeccion("titulo-vistazo", "De un vistazo", { href: "#/modulos", texto: "Mis módulos" }),
    dia.tarjetas.length
      ? crear("ul", { class: "vistazo" }, ...crearTarjetas(almacen, dia, vista, recargar))
      : crear("p", { class: "tarjeta" }, "Aquí verás agua, libros, deporte y lo que tú elijas. Actívalo en Mis módulos."),
  );
}
