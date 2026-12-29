import { crearAlmacenDemo } from "./datos/demo.js";
import { mostrarHoy } from "./pantallas/hoy.js";

// Solo para pruebas: index.html?estado=vacia, cargando o error.
const estado = new URLSearchParams(location.search).get("estado");

mostrarHoy(document.querySelector("#pantalla"), crearAlmacenDemo(estado));
