import { crear, crearBoton } from "../dom.js";
import { aClave } from "../plan/fechas.js";
import { crearVolver, montarPantalla } from "./comunes.js";
import { confirmar } from "./editor.js";
import { mostrarError, mostrarMensaje } from "./mensajes.js";
import { crearFrases, crearHorasMaximas, crearNombre } from "./preferencias.js";

export function mostrarAjustes(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Ajustes",
    lineas: [crearVolver("#/mas", "Más")],
    clase: "columnas",
    cargando: "Cargando tus ajustes…",
    error: "No he podido cargar tus ajustes",
    pedir: () => almacen.cargarPreferencias(),
    pintar: (preferencias, { recargar }) => [
      crearNombre(almacen, preferencias),
      crearHorasMaximas(almacen, preferencias),
      crearFrases(almacen, preferencias, recargar),
      crearCopia(almacen, recargar),
      crearPendiente("Calendario", "Podrás ver aquí tus citas de Google Calendar.", "Conectar calendario"),
      crearPendiente("Borrar mi cuenta", "Podrás borrar tu cuenta con todo su contenido. Antes te pediré confirmación.", "Borrar cuenta"),
      crear(
        "section",
        { class: "tarjeta" },
        crear("h2", {}, "Ir a otra parte"),
        crear(
          "ul",
          { class: "lista" },
          crear("li", {}, crear("a", { class: "enlace-suelto", href: "#/primeros-pasos" }, "Repetir los primeros pasos")),
          crear("li", {}, crear("a", { class: "enlace-suelto", href: "#/entrada" }, "Cambiar entre la demo y mis datos")),
        ),
      ),
    ],
  });
}

const TAMANO_MAXIMO = 5 * 1024 * 1024; // Más no cabe en el almacenamiento del navegador.

function crearCopia(almacen, recargar) {
  const boton = crearBoton("Descargar copia", async () => {
    try {
      descargar(await almacen.exportar(), `cauce-copia-${aClave(new Date())}.json`);
      mostrarMensaje("Copia descargada. Guárdala en un sitio seguro: no va cifrada.");
    } catch {
      mostrarError("No he podido preparar la copia. Vuelve a intentarlo.");
    }
  });

  // El campo de archivo va oculto y lo abre el botón, para que se vea como los demás.
  const archivo = crear("input", { type: "file", accept: ".json,application/json", hidden: "" });
  archivo.addEventListener("change", async () => {
    const [elegido] = archivo.files;
    if (elegido) await restaurar(almacen, elegido, recargar);
    archivo.value = ""; // Permite volver a elegir el mismo archivo.
  });
  const botonRestaurar = crearBoton("Restaurar copia", () => archivo.click(), "boton boton--secundario");
  botonRestaurar.dataset.foco = "restaurar";

  boton.disabled = almacen.esDemo;
  botonRestaurar.disabled = almacen.esDemo;
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Copia de mis datos"),
    crear("p", {}, "Tus datos están solo en este navegador. Descarga una copia de vez en cuando."),
    almacen.esDemo ? crear("p", { class: "texto-suave" }, "En la demo no hay datos tuyos que copiar.") : "",
    crear("div", { class: "botones" }, boton, botonRestaurar),
    archivo,
  );
}

const contar = (cantidad, singular) => `${cantidad} ${singular}${cantidad === 1 ? "" : "s"}`;

async function restaurar(almacen, archivo, recargar) {
  let texto;
  let resumen;
  try {
    if (archivo.size > TAMANO_MAXIMO) throw new Error("Archivo demasiado grande.");
    texto = await archivo.text();
    resumen = await almacen.revisarCopia(texto);
  } catch {
    mostrarError("Este archivo no es una copia válida de Cauce. Tus datos siguen como estaban.");
    return;
  }
  const seguro = await confirmar(
    "¿Restaurar esta copia?",
    `Tiene ${contar(resumen.tareas, "tarea")} y ${contar(resumen.objetivos, "objetivo")}. Sustituye todo lo que hay ahora en Cauce y no se puede deshacer.`,
    "Restaurar",
  );
  if (!seguro) return;
  try {
    await almacen.restaurar(texto);
  } catch {
    mostrarError("No he podido restaurar la copia. Tus datos siguen como estaban.");
    return;
  }
  window.dispatchEvent(new Event("cauce:modulos"));
  mostrarMensaje("Copia restaurada.");
  recargar(["restaurar"]);
}

function descargar(texto, nombre) {
  const direccion = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
  const enlace = crear("a", { href: direccion, download: nombre });
  enlace.click();
  // Se espera un poco para que el navegador empiece la descarga.
  setTimeout(() => URL.revokeObjectURL(direccion), 1000);
}

function crearPendiente(titulo, texto, accion) {
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, titulo),
    crear("p", {}, texto),
    crear("p", { class: "texto-suave" }, "Aún no está disponible."),
    crear("button", { class: "boton", type: "button", disabled: "" }, accion),
  );
}
