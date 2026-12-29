import { crearAlmacenDemo } from "./datos/demo.js";
import { mostrarHoy } from "./pantallas/hoy.js";
import { mostrarMas } from "./pantallas/mas.js";
import { mostrarSemana } from "./pantallas/semana.js";
import { mostrarObjetivo, mostrarVision } from "./pantallas/vision.js";

// Solo para pruebas: index.html?estado=vacia, cargando o error.
const estado = new URLSearchParams(location.search).get("estado");
const almacen = crearAlmacenDemo(estado);
const contenedor = document.querySelector("#pantalla");

const RUTAS = {
  hoy: { nombre: "Hoy", mostrar: mostrarHoy },
  semana: { nombre: "Semana", mostrar: mostrarSemana },
  vision: {
    nombre: "Visión",
    mostrar: (destino, datos, id) => (id ? mostrarObjetivo(destino, datos, id) : mostrarVision(destino, datos)),
  },
  mas: { nombre: "Más", mostrar: mostrarMas },
};

/** Lee la dirección: «#/vision/ingles» → ruta «vision», id «ingles». */
function leerDireccion() {
  const [, ruta, id] = location.hash.split("/");
  return Object.hasOwn(RUTAS, ruta) ? { ruta, id } : { ruta: "hoy" };
}

function navegar() {
  const { ruta, id } = leerDireccion();
  RUTAS[ruta].mostrar(contenedor, almacen, id);
  document.title = `${RUTAS[ruta].nombre} · Cauce`;

  for (const enlace of document.querySelectorAll(".navegacion a")) {
    if (enlace.hash === `#/${ruta}`) enlace.setAttribute("aria-current", id ? "true" : "page");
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
