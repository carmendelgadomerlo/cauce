// Inicio: todo de un vistazo. Cada sección aparece solo si su módulo está activo.
import { crear } from "../dom.js";
import { saludar } from "../plan/saludo.js";
import { crearCabecera, crearTituloSeccion, montarPantalla } from "./comunes.js";
import { crearTusDias } from "./dias.js";
import { crearTuEstanteria } from "./libros.js";
import { crearTuMontana } from "./montana.js";
import { crearQueNoSeTePase } from "./renovaciones.js";
import { crearTarjetas } from "./tarjetas.js";
import { crearTuDia } from "./tu-dia.js";

const formatoFecha = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" });

export function mostrarInicio(contenedor, almacen) {
  const frase = crear("blockquote", { class: "frase", hidden: "" });
  return montarPantalla(contenedor, {
    titulo: saludar(new Date(), ""),
    lineas: [frase],
    cabecera: (h1, lineas) => {
      const cabecera = crearCabecera(h1, lineas, "cabecera--inicio");
      h1.before(crear("p", { class: "cabecera__dato" }, formatoFecha.format(new Date())));
      return cabecera;
    },
    clase: "inicio",
    cargando: "Cargando tu día…",
    error: "No he podido cargar tu día",
    pedir: () => almacen.cargarDia(),
    pintar: (dia, pantalla) => {
      pantalla.titulo.textContent = saludar(new Date(), dia.nombre);
      pintarFrase(frase, dia.frase);
      const parejas = [
        dia.modulos.has("renovaciones") ? crearQueNoSeTePase(dia) : null,
        dia.montana ? crearTuMontana(dia) : null,
        dia.modulos.has("dias") ? crearTusDias(almacen, dia) : null,
        dia.modulos.has("libros") ? crearTuEstanteria(almacen, dia, pantalla.recargar) : null,
      ].filter(Boolean);
      return [
        crearDeUnVistazo(almacen, dia, pantalla.recargar),
        crearTuDia(almacen, dia, pantalla.recargar),
        parejas.length ? crear("div", { class: "parejas" }, ...parejas) : "",
      ];
    },
  });
}

function pintarFrase(nodo, frase) {
  nodo.hidden = !frase;
  nodo.replaceChildren(...(frase ? [frase.texto, frase.autor ? crear("cite", {}, frase.autor) : ""] : []));
  if (frase?.obra) nodo.lastChild.append(", ", crear("em", {}, frase.obra));
}

function crearDeUnVistazo(almacen, dia, recargar) {
  return crear(
    "section",
    { "aria-labelledby": "titulo-vistazo" },
    crearTituloSeccion("titulo-vistazo", "De un vistazo", { href: "#/modulos", texto: "Mis módulos" }),
    dia.tarjetas.length
      ? crear("ul", { class: "vistazo" }, ...crearTarjetas(almacen, dia, recargar))
      : crear("p", { class: "tarjeta" }, "Aquí verás agua, libros, deporte y lo que tú elijas. Actívalo en Mis módulos."),
  );
}
