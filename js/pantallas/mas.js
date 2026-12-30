// Más: todos los módulos activos, a un toque, y lo general de la app.
import { crear } from "../dom.js";
import { MODULOS, rutaDe } from "../modulos/catalogo.js";
import { montarPantalla } from "./comunes.js";

const GENERALES = [
  { href: "#/modulos", nombre: "Mis módulos", detalle: "Activa, apaga y ordena lo que quieres ver." },
  { href: "#/ajustes", nombre: "Ajustes", detalle: "Tu nombre, las frases, las horas máximas y tus datos." },
  { href: "#/creditos", nombre: "Créditos", detalle: "Los cuadros, las tipografías y sus licencias." },
];

export function mostrarMas(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Más",
    clase: "columnas",
    cargando: "Cargando…",
    error: "No he podido cargar tus módulos",
    // Si los datos no se pueden leer, se llega igual a Ajustes, donde se restaura una copia.
    pedir: () => almacen.cargarMenu().catch(() => new Set()),
    pintar: (activos) => {
      const modulos = MODULOS.filter(({ id }) => activos.has(id)).map((modulo) => ({ href: rutaDe(modulo), nombre: modulo.nombre, detalle: modulo.descripcion }));
      return [modulos.length ? crearLista("Lo que usas", modulos) : "", crearLista("Cauce", GENERALES)];
    },
  });
}

const crearLista = (titulo, enlaces) =>
  crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, titulo),
    crear(
      "ul",
      { class: "lista" },
      ...enlaces.map(({ href, nombre, detalle }) =>
        crear("li", { class: "fila" }, crear("a", { class: "fila__enlace", href }, nombre), crear("p", { class: "texto-suave" }, detalle)),
      ),
    ),
  );
