import { BORRAR_CUENTA_ACTIVO } from "../datos/conexion.js";
import { crear, crearBoton } from "../dom.js";
import { aClave } from "../plan/fechas.js";
import { crearVolver, formatearFecha, montarPantalla } from "./comunes.js";
import { crearSeccionBorrar, crearSeccionCuenta } from "./cuenta.js";
import { confirmar } from "./editor.js";
import { descargar } from "./exportar.js";
import { mostrarError, mostrarMensaje } from "./mensajes.js";
import { crearCuandoNoDaTiempo, crearFrases, crearHorasMaximas, crearNombre } from "./preferencias.js";

export function mostrarAjustes(contenedor, almacen, cuenta, alSalir) {
  return montarPantalla(contenedor, {
    titulo: "Ajustes",
    lineas: [crearVolver("#/mas", "Más")],
    clase: "columnas",
    cargando: "Cargando tus ajustes…",
    error: "No he podido cargar tus ajustes",
    pedir: async () => ({ ...(await almacen.cargarPreferencias()), cuantasFotos: await almacen.contarFotos() }),
    pintar: (preferencias, { recargar }) => [
      almacen.esDemo ? "" : crearSeccionCuenta(cuenta, { alSalir, cuantasFotos: preferencias.cuantasFotos }),
      crearNombre(almacen, preferencias),
      crearHorasMaximas(almacen, preferencias),
      crearCuandoNoDaTiempo(almacen, preferencias),
      crearFrases(almacen, preferencias, recargar),
      crearCopia(almacen, preferencias.cuantasFotos, recargar, almacen.enCuenta ? cuenta.copiaAnterior() : null),
      crearPendiente("Calendario", "Podrás ver aquí tus citas de Google Calendar.", "Conectar calendario"),
      BORRAR_CUENTA_ACTIVO
        ? almacen.enCuenta ? crearSeccionBorrar(cuenta, alSalir) : ""
        : crearPendiente("Borrar mi cuenta", "Podrás borrar tu cuenta con todo su contenido. Antes te pediré confirmación.", "Borrar cuenta"),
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

const TAMANO_MAXIMO = 80 * 1024 * 1024; // Con fotos, una copia puede ocupar bastante.

/** `anterior`: lo que había antes de subir o sustituir algo, si se guardó. */
function crearCopia(almacen, cuantasFotos, recargar, anterior) {
  const conFotos = crear("input", { class: "tarea__casilla", type: "checkbox" });
  conFotos.checked = true;
  const boton = crearBoton("Descargar copia", async () => {
    try {
      descargar(await almacen.exportar({ conFotos: cuantasFotos > 0 && conFotos.checked }), `cauce-copia-${aClave(new Date())}.json`, "application/json");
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
    crear("p", {}, almacen.enCuenta ? "Tus datos están en tu cuenta y en este dispositivo. Aun así, descarga una copia de vez en cuando." : "Tus datos están solo en este navegador. Descarga una copia de vez en cuando."),
    almacen.esDemo ? crear("p", { class: "texto-suave" }, "En la demo no hay datos tuyos que copiar.") : "",
    cuantasFotos && !almacen.esDemo ? crear("label", { class: "casilla" }, conFotos, `Incluir mis imágenes (${cuantasFotos})`) : "",
    crear("div", { class: "botones" }, boton, botonRestaurar),
    archivo,
    anterior
      ? crear(
          "div",
          {},
          crear("p", { class: "texto-suave" }, `También guardo lo que había el ${formatearFecha(anterior.dia)}, antes de sustituirlo.`),
          crearBoton("Descargar la de antes", () => descargar(JSON.stringify(anterior.datos, null, 2), `cauce-copia-anterior-${anterior.dia}.json`, "application/json"), "boton boton--secundario"),
        )
      : "",
  );
}

const contar = (cantidad, singular, plural = `${singular}s`) => `${cantidad} ${cantidad === 1 ? singular : plural}`;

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
  const fotos = resumen.fotos ? ` y ${contar(resumen.fotos, "imagen", "imágenes")}` : ". No lleva imágenes";
  const seguro = await confirmar(
    "¿Restaurar esta copia?",
    `Tiene ${contar(resumen.tareas, "tarea")}, ${contar(resumen.objetivos, "objetivo")}${fotos}. Sustituye todo lo que hay ahora en Cauce${almacen.enCuenta ? ", también en tu cuenta y en tus otros dispositivos," : ""} y no se puede deshacer.`,
    "Restaurar",
  );
  if (!seguro) return;
  let fallidas;
  try {
    fallidas = await almacen.restaurar(texto);
  } catch {
    mostrarError("No he podido restaurar la copia. Tus datos siguen como estaban.");
    return;
  }
  window.dispatchEvent(new Event("cauce:modulos"));
  mostrarMensaje(fallidas ? `Copia restaurada, pero no he podido guardar ${contar(fallidas, "imagen", "imágenes")}. Puede que falte espacio.` : "Copia restaurada.");
  recargar(["restaurar"]);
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
