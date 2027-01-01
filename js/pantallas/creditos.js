// Créditos: de quién son los cuadros y las fuentes, y con qué licencia se usan.
import { crear } from "../dom.js";
import { LAMINAS } from "../modulos/laminas.js";
import { crearCabecera, crearVolver } from "./comunes.js";

// Mismos datos que en assets/cuadros/CREDITOS.md. Los títulos van como los da el museo.
const CUADROS = [
  { uso: "Entrada", titulo: "Water Lilies", anio: "1906", obra: 16568 },
  { uso: "Enero", titulo: "Stacks of Wheat (Sunset, Snow Effect)", anio: "1890–91", obra: 81545 },
  { uso: "Febrero", titulo: "Sandvika, Norway", anio: "1895", obra: 86998 },
  { uso: "Marzo", titulo: "The Petite Creuse River", anio: "1889", obra: 81546 },
  { uso: "Abril", titulo: "The Artist's House at Argenteuil", anio: "1873", obra: 16554 },
  { uso: "Mayo", titulo: "Irises", anio: "1914–17", obra: 4887 },
  { uso: "Junio", titulo: "Poppy Field (Giverny)", anio: "1890–91", obra: 4783 },
  { uso: "Julio", titulo: "Water Lily Pond", anio: "1900", obra: 87088 },
  { uso: "Agosto", titulo: "The Beach at Sainte-Adresse", anio: "1867", obra: 14598 },
  { uso: "Septiembre", titulo: "Stacks of Wheat (End of Summer)", anio: "1890–91", obra: 64818 },
  { uso: "Octubre", titulo: "Branch of the Seine near Giverny (Mist)", anio: "1897", obra: 16564 },
  { uso: "Noviembre", titulo: "Houses of Parliament, London", anio: "1900–1", obra: 16584 },
  { uso: "Diciembre", titulo: "Stack of Wheat (Snow Effect, Overcast Day)", anio: "1890–91", obra: 16560 },
];
const FUENTES = [
  { nombre: "Italiana", autor: "© 2011 Santiago Orozco", licencia: "assets/fuentes/italiana/OFL.txt" },
  { nombre: "Jost", autor: "© 2020 The Jost Project Authors", licencia: "assets/fuentes/jost/OFL.txt" },
];

const crearEnlace = (href, texto) => crear("a", { href, target: "_blank", rel: "noopener noreferrer" }, texto);

export function mostrarCreditos(contenedor) {
  contenedor.replaceChildren(
    crearCabecera(crear("h1", { tabindex: "-1" }, "Créditos"), [crearVolver("#/mas", "Más")]),
    crear(
      "div",
      { class: "contenido dos-columnas creditos" },
      crear(
        "section",
        { class: "tarjeta" },
        crear("h2", {}, "Cuadros"),
        crear(
          "p",
          {},
          "Todos son de Claude Monet y pertenecen al ",
          crearEnlace("https://www.artic.edu/", "Art Institute of Chicago"),
          ", que los marca como dominio público y ofrece sus imágenes con licencia ",
          crearEnlace("https://creativecommons.org/publicdomain/zero/1.0/deed.es", "CC0 1.0"),
          ". Están recortados y reducidos.",
        ),
        crear(
          "ul",
          { class: "lista" },
          ...CUADROS.map(({ uso, titulo, anio, obra }) =>
            crear(
              "li",
              { class: "fila" },
              crear("p", { class: "texto-suave" }, uso),
              crear("p", {}, crear("a", { class: "enlace-suelto", href: `https://www.artic.edu/artworks/${obra}`, target: "_blank", rel: "noopener noreferrer", lang: "en" }, titulo), ` ${anio}`),
            ),
          ),
        ),
      ),
      crear(
        "div",
        { class: "pila" },
        crear(
          "section",
          { class: "tarjeta" },
          crear("h2", {}, "Láminas del tablero"),
          crear(
            "p",
            {},
            "Son del ",
            crearEnlace("https://www.artic.edu/", "Art Institute of Chicago"),
            " y del ",
            crearEnlace("https://www.clevelandart.org/", "Cleveland Museum of Art"),
            ", en dominio público y con imágenes ",
            crearEnlace("https://creativecommons.org/publicdomain/zero/1.0/deed.es", "CC0 1.0"),
            ". Están recortadas y reducidas.",
          ),
          crear(
            "ul",
            { class: "lista" },
            ...LAMINAS.filter(({ credito }) => credito).map(({ nombre, credito: { titulo, autor, anio, enlace } }) =>
              crear(
                "li",
                { class: "fila" },
                crear("p", { class: "texto-suave" }, nombre),
                crear("p", {}, crear("a", { class: "enlace-suelto", href: enlace, target: "_blank", rel: "noopener noreferrer", lang: "en" }, titulo), ` ${autor}, ${anio}`),
              ),
            ),
          ),
        ),
        crear(
          "section",
          { class: "tarjeta" },
          crear("h2", {}, "Dibujos"),
          crear("p", {}, "Los dibujos de metas del tablero, también en acuarela, y las figuras de deporte son propios de Cauce."),
        ),
        crear(
          "section",
          { class: "tarjeta" },
          crear("h2", {}, "Tipografías"),
          crear("p", {}, "Las dos usan la licencia SIL Open Font License 1.1."),
          crear(
            "ul",
            { class: "lista" },
            ...FUENTES.map(({ nombre, autor, licencia }) =>
              crear("li", { class: "fila" }, crear("p", {}, crear("strong", {}, nombre)), crear("p", { class: "texto-suave" }, autor), crear("a", { class: "enlace-suelto", href: licencia, target: "_blank" }, `Licencia de ${nombre}`)),
            ),
          ),
        ),
        crear(
          "section",
          { class: "tarjeta" },
          crear("h2", {}, "Programas"),
          crear("p", {}, "El inicio de sesión usa supabase-js 2.121.0, de Supabase, con licencia MIT."),
          crear("a", { class: "enlace-suelto", href: "js/externos/supabase-js/LICENSE", target: "_blank" }, "Licencia de supabase-js"),
        ),
        crear(
          "section",
          { class: "tarjeta" },
          crear("h2", {}, "Frases"),
          crear("p", {}, "Las frases sin autor son de Cauce. Las demás son de autores en dominio público, con traducción propia, salvo la de Antonio Machado, que está en su idioma."),
        ),
      ),
    ),
  );
}
