import { crearAlmacenDemo } from "./datos/demo.js";
import { mostrarAjustes } from "./pantallas/ajustes.js";
import { mostrarEntrada } from "./pantallas/entrada.js";
import { mostrarEstadisticas } from "./pantallas/estadisticas.js";
import { mostrarHoy } from "./pantallas/hoy.js";
import { mostrarMas } from "./pantallas/mas.js";
import { mostrarModulos } from "./pantallas/modulos.js";
import { mostrarPrimerosPasos } from "./pantallas/primeros-pasos.js";
import { mostrarSemana } from "./pantallas/semana.js";
import { mostrarObjetivo, mostrarVision } from "./pantallas/vision.js";

// Solo para pruebas: index.html?estado=vacia, cargando o error.
const estado = new URLSearchParams(location.search).get("estado");
const almacen = crearAlmacenDemo(estado);
const contenedor = document.querySelector("#pantalla");
const navegacion = document.querySelector(".navegacion");

// `menu`: enlace de la barra que se resalta, si no es el de la propia pantalla.
// `sinBarra`: la pantalla se ve antes de entrar en la app.
const RUTAS = {
  hoy: { nombre: "Hoy", mostrar: mostrarHoy },
  semana: { nombre: "Semana", mostrar: mostrarSemana },
  vision: {
    nombre: "Visión",
    mostrar: (destino, datos, id) => (id ? mostrarObjetivo(destino, datos, id) : mostrarVision(destino, datos)),
  },
  mas: { nombre: "Más", mostrar: mostrarMas },
  modulos: { nombre: "Mis módulos", mostrar: mostrarModulos, menu: "mas" },
  estadisticas: { nombre: "Estadísticas", mostrar: mostrarEstadisticas, menu: "mas" },
  ajustes: { nombre: "Ajustes", mostrar: mostrarAjustes, menu: "mas" },
  entrada: { nombre: "Entrada", mostrar: mostrarEntrada, sinBarra: true },
  "primeros-pasos": { nombre: "Primeros pasos", mostrar: mostrarPrimerosPasos, sinBarra: true },
};

/** Lee la dirección: «#/vision/ingles» → ruta «vision», id «ingles». */
function leerDireccion() {
  const [, ruta, id] = location.hash.split("/");
  return Object.hasOwn(RUTAS, ruta) ? { ruta, id } : { ruta: "hoy" };
}

function navegar() {
  const { ruta, id } = leerDireccion();
  const { nombre, mostrar, menu, sinBarra = false } = RUTAS[ruta];
  mostrar(contenedor, almacen, id);
  document.title = `${nombre} · Cauce`;
  navegacion.hidden = sinBarra;

  for (const enlace of navegacion.querySelectorAll("a")) {
    // "page" es la pantalla exacta; "true", una que cuelga de ella.
    if (enlace.hash === `#/${menu ?? ruta}`) enlace.setAttribute("aria-current", id || menu ? "true" : "page");
    else enlace.removeAttribute("aria-current");
  }
}

window.addEventListener("hashchange", () => {
  navegar();
  // Al cambiar de pantalla, el teclado y los lectores empiezan por el título.
  window.scrollTo(0, 0);
  contenedor.querySelector("h1").focus({ preventScroll: true });
});

navegar();
