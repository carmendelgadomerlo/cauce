import { crearAlmacen, crearDatosVacios } from "./datos/almacen.js";
import { CLAVE_PUBLICA, URL_PROYECTO } from "./datos/conexion.js";
import { crearCuenta } from "./datos/cuenta.js";
import { crearDatosDemo, crearPersistenciaMemoria } from "./datos/demo.js";
import { leerEnlace } from "./datos/enlaces.js";
import { crearFotosNavegador } from "./datos/fotos.js";
import { crearPersistenciaLocal } from "./datos/local.js";
import { simularEstado } from "./datos/pruebas.js";
import { crearSesion } from "./datos/sesion.js";
import { buscarModulo } from "./modulos/catalogo.js";
import { mostrarAjustes } from "./pantallas/ajustes.js";
import { mostrarCalendario } from "./pantallas/calendario.js";
import { mostrarCompra } from "./pantallas/compra.js";
import { mostrarCreditos } from "./pantallas/creditos.js";
import { crearFondo } from "./pantallas/cuadros.js";
import { mostrarCrearCuenta, mostrarIniciarSesion, mostrarNuevaContrasena, mostrarRecuperar } from "./pantallas/cuenta.js";
import { mostrarEntrada } from "./pantallas/entrada.js";
import { mostrarEstadisticas } from "./pantallas/estadisticas.js";
import { mostrarGuardados } from "./pantallas/guardados.js";
import { mostrarInicio } from "./pantallas/inicio.js";
import { mostrarLibros } from "./pantallas/libros.js";
import { mostrarMas } from "./pantallas/mas.js";
import { mostrarModulo } from "./pantallas/modulo.js";
import { mostrarModulos } from "./pantallas/modulos.js";
import { mostrarPortada } from "./pantallas/portada.js";
import { mostrarPrimerosPasos } from "./pantallas/primeros-pasos.js";
import { mostrarRenovaciones } from "./pantallas/renovaciones.js";
import { mostrarObjetivo, mostrarVision } from "./pantallas/vision.js";
import { aClave } from "./plan/fechas.js";

const contenedor = document.querySelector("#pantalla");
const navegacion = document.querySelector(".navegacion");
const cintaDemo = document.querySelector(".cinta-demo");

// --- Demo o datos propios

const CLAVE_MODO = "cauce:modo";

const crearDemo = (datos) => ({ ...crearAlmacen(crearPersistenciaMemoria(datos)), esDemo: true });
const crearPropio = () => ({ ...crearAlmacen(crearPersistenciaLocal(localStorage), undefined, crearFotosNavegador()), esDemo: false });

/** El navegador puede tener bloqueado el almacenamiento. En ese caso no hay datos propios. */
function hayDatosPropios() {
  try {
    return crearPersistenciaLocal(localStorage).existe();
  } catch {
    return false;
  }
}

function enDemo() {
  try {
    return sessionStorage.getItem(CLAVE_MODO) === "demo";
  } catch {
    return false;
  }
}

function elegirAlmacen() {
  // Solo para desarrollar: index.html?estado=vacia, cargando o error. No toca los datos propios.
  const estado = new URLSearchParams(location.search).get("estado");
  if (estado) return simularEstado(crearDemo(estado === "vacia" ? crearDatosVacios() : crearDatosDemo()), estado);
  if (enDemo()) return crearDemo(crearDatosDemo());
  if (hayDatosPropios()) return crearPropio();
  return null;
}

let almacen = elegirAlmacen();

// --- Cuenta. Es opcional: sin ella no se descarga nada de Supabase.

/** localStorage, o uno vacío que no guarda si el navegador lo tiene bloqueado. */
function abrirGuardado() {
  try {
    localStorage.getItem(CLAVE_MODO);
    return localStorage;
  } catch {
    return { length: 0, key: () => null, getItem: () => null, setItem() {}, removeItem() {} };
  }
}
const guardado = abrirGuardado();
const cuenta = crearCuenta({ guardado, sesion: crearSesion({ url: URL_PROYECTO, clave: CLAVE_PUBLICA, guardado }) });

/** El enlace de un correo. Se lee una sola vez y se limpia la dirección, para que el código no quede a la vista. */
const enlace = leerEnlace(location);
if (enlace) {
  history.replaceState(null, "", `${location.pathname}#/${enlace.esAlta ? "iniciar-sesion" : "nueva-contrasena"}`);
  if (enlace.codigo) {
    enlace.sesion = cuenta.usarEnlace(enlace.codigo);
    enlace.sesion.then(() => enlace.esAlta && alEntrar(), () => {}); // Si falla, lo cuenta su pantalla.
  }
}

function alEntrar() {
  empezar();
}

function alSalir() {
  location.hash = "#/entrada";
}

function verDemo() {
  almacen = crearDemo(crearDatosDemo());
  try {
    // Solo recuerda que esta pestaña está en la demo. Los datos no se guardan.
    sessionStorage.setItem(CLAVE_MODO, "demo");
  } catch {
    // Sin almacenamiento, la demo dura hasta recargar.
  }
  location.hash = "#/inicio";
}

function empezar() {
  const esNuevo = !hayDatosPropios();
  if (esNuevo) crearPersistenciaLocal(localStorage).escribir(crearDatosVacios());
  sessionStorage.removeItem(CLAVE_MODO);
  almacen = crearPropio();
  location.hash = esNuevo ? "#/primeros-pasos" : "#/inicio";
}

// --- Pantallas

const PESTANAS_VISION = ["tablero", "montana"];

// `menu`: enlace de la barra que se resalta, si no es el de la propia pantalla.
// `sinBarra`: la pantalla se ve antes de entrar en la app. `sinDatos`: no los necesita.
export const RUTAS = {
  inicio: { nombre: "Inicio", mostrar: mostrarInicio },
  calendario: { nombre: "Calendario", mostrar: mostrarCalendario },
  vision: {
    nombre: "Visión",
    mostrar: (destino, datos, id) => (!id || PESTANAS_VISION.includes(id) ? mostrarVision(destino, datos, id) : mostrarObjetivo(destino, datos, id)),
  },
  mas: { nombre: "Más", mostrar: mostrarMas },
  modulos: { nombre: "Mis módulos", mostrar: mostrarModulos, menu: "mas" },
  modulo: { nombre: (id) => buscarModulo(id)?.nombre ?? "Módulo", mostrar: mostrarModulo, menu: "inicio" },
  creditos: { nombre: "Créditos", mostrar: mostrarCreditos, menu: "mas" },
  libros: { nombre: "Libros", mostrar: mostrarLibros, menu: "inicio" },
  recordatorios: { nombre: "Recordatorios", mostrar: mostrarRenovaciones, menu: "inicio" },
  guardados: { nombre: "Guardados", mostrar: mostrarGuardados, menu: "inicio" },
  compra: { nombre: "Lista de la compra", mostrar: mostrarCompra, menu: "inicio" },
  estadisticas: { nombre: "Estadísticas", mostrar: mostrarEstadisticas, menu: "mas" },
  ajustes: { nombre: "Ajustes", mostrar: (destino, datos) => mostrarAjustes(destino, datos, cuenta, alSalir), menu: "mas" },
  entrada: {
    nombre: "Entrada",
    mostrar: (destino) => mostrarEntrada(destino, { hayDatos: hayDatosPropios(), empezar, verDemo }),
    sinBarra: true,
    sinDatos: true,
  },
  "iniciar-sesion": { nombre: "Iniciar sesión", mostrar: (destino) => mostrarIniciarSesion(destino, cuenta, alEntrar), sinBarra: true, sinDatos: true },
  "recuperar-contrasena": { nombre: "Recuperar la contraseña", mostrar: (destino) => mostrarRecuperar(destino, cuenta), sinBarra: true, sinDatos: true },
  "nueva-contrasena": { nombre: "Nueva contraseña", mostrar: (destino) => mostrarNuevaContrasena(destino, cuenta, enlace, alEntrar), sinBarra: true, sinDatos: true },
  "crear-cuenta": { nombre: "Crear cuenta", mostrar: (destino) => mostrarCrearCuenta(destino, cuenta), sinBarra: true, sinDatos: true },
  "primeros-pasos": { nombre: "Primeros pasos", mostrar: mostrarPrimerosPasos, sinBarra: true },
};

// Direcciones antiguas, por si están guardadas en favoritos.
const ANTIGUAS = {
  hoy: () => "inicio",
  semana: () => "calendario/semana",
  renovaciones: () => "recordatorios",
  configurar: (id) => (id ? `modulo/${id}` : "modulos"),
};

/** Lee la dirección: «#/vision/ingles» → ruta «vision», id «ingles». */
function leerDireccion() {
  const [, ruta, id] = location.hash.split("/");
  return Object.hasOwn(RUTAS, ruta) ? { ruta, id } : { ruta: "inicio" };
}

let diaMostrado;
let fondo;

/** El cuadro de fondo cambia con el mes, también si la app se queda abierta. */
function ponerFondo(dia) {
  if (fondo && diaMostrado?.slice(0, 7) === dia.slice(0, 7)) return;
  const nuevo = crearFondo();
  if (fondo) fondo.replaceWith(nuevo);
  else document.body.prepend(nuevo);
  fondo = nuevo;
}

function navegar() {
  const [, pedida, resto] = location.hash.split("/");
  if (Object.hasOwn(ANTIGUAS, pedida)) {
    location.replace(`#/${ANTIGUAS[pedida](resto)}`);
    return;
  }
  const { ruta, id } = leerDireccion();
  if (!almacen && !RUTAS[ruta].sinDatos) {
    location.replace("#/entrada");
    return;
  }
  for (const ventana of document.querySelectorAll("dialog[open]")) ventana.close();

  const { nombre, mostrar, menu, sinBarra = false } = RUTAS[ruta];
  mostrar(contenedor, almacen, id);
  const dia = aClave(new Date());
  ponerFondo(dia);
  diaMostrado = dia;
  document.title = `${typeof nombre === "function" ? nombre(id) : nombre} · Cauce`;
  navegacion.hidden = sinBarra;
  cintaDemo.hidden = sinBarra || !almacen?.esDemo;

  for (const enlace of navegacion.querySelectorAll("a")) {
    // "page" es la pantalla exacta; "true", una que cuelga de ella.
    if (enlace.hash === `#/${menu ?? ruta}`) enlace.setAttribute("aria-current", id || menu ? "true" : "page");
    else enlace.removeAttribute("aria-current");
  }
  actualizarMenu();
}

/** «Visión» solo sale en la barra si su módulo está activo. */
async function actualizarMenu() {
  const modulos = await almacen?.cargarMenu().catch(() => null);
  if (modulos) navegacion.querySelector('a[href="#/vision"]').parentElement.hidden = !modulos.has("vision");
}

window.addEventListener("cauce:modulos", actualizarMenu);
window.addEventListener("cauce:datos", () => navegar());

window.addEventListener("hashchange", () => {
  navegar();
  // Al cambiar de pantalla, el teclado y los lectores empiezan por el título.
  window.scrollTo(0, 0);
  contenedor.querySelector("h1")?.focus({ preventScroll: true });
});

// Si la app se queda abierta de un día para otro, se pone al día al volver a ella.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && diaMostrado !== aClave(new Date())) navegar();
});

if (!new URLSearchParams(location.search).has("estado")) mostrarPortada();
navegar();
cuenta.revisar();
