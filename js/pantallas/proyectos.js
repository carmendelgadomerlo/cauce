// El siguiente paso de un proyecto: darlo por hecho y poner el próximo.
import { crear, crearBoton } from "../dom.js";
import { abrirVentana, crearControl } from "./editor.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

/** Pide un paso, que puede ir vacío. Devuelve { paso }, o null si se cancela. */
function pedirPaso(titulo, texto) {
  return abrirVentana(titulo, (cerrar) => {
    const control = crearControl({ id: "paso", etiqueta: "Próximo paso", tipo: "texto", maximo: 120 }, "");
    const formulario = crear(
      "form",
      { class: "pila" },
      texto ? crear("p", {}, texto) : "",
      control.nodo,
      crear("div", { class: "botones" }, crear("button", { class: "boton", type: "submit" }, "Guardar"), crearBoton("Cancelar", () => cerrar(), "boton boton--secundario")),
    );
    formulario.addEventListener("submit", (evento) => {
      evento.preventDefault();
      cerrar({ paso: control.leer() });
    });
    return formulario;
  });
}

/** Tick del siguiente paso o, si no hay ninguno, el botón para ponerlo. */
export function crearSiguientePaso(almacen, { id, titulo, siguiente }, recargar) {
  const foco = [`paso-${id}`];
  if (!siguiente) {
    const boton = crearBoton(
      "Poner el siguiente paso",
      async () => {
        const respuesta = await pedirPaso(`Siguiente paso de «${titulo}»`);
        if (respuesta && (await intentar(() => almacen.ponerSiguientePaso(id, respuesta.paso)))) recargar(foco);
      },
      "boton-texto",
    );
    boton.setAttribute("aria-label", `Poner el siguiente paso de «${titulo}»`);
    boton.dataset.foco = foco[0];
    return boton;
  }
  const casilla = crear("input", { class: "tarea__casilla", type: "checkbox", "data-foco": foco[0] });
  casilla.addEventListener("change", async () => {
    const respuesta = await pedirPaso("¿Cuál es el próximo paso?", `«${siguiente}» queda hecho. Si aún no sabes cómo sigue, déjalo vacío.`);
    let deshacer;
    if (!respuesta || !(await intentar(async () => (deshacer = await almacen.completarPaso(id, respuesta.paso))))) {
      casilla.checked = false;
      return;
    }
    recargar(foco);
    mostrarMensaje("Un paso menos.", async () => {
      await deshacer();
      recargar(foco);
    });
  });
  return crear("label", { class: "tarea" }, casilla, crear("span", { class: "tarea__texto" }, siguiente));
}

/** Pasos ya hechos, del más reciente al más antiguo. */
export function crearPasosHechos({ pasos = [] }, formatearFecha) {
  if (!pasos.length) return "";
  return crear(
    "details",
    { class: "historial" },
    crear("summary", {}, `${pasos.length} ${pasos.length === 1 ? "paso hecho" : "pasos hechos"}`),
    crear("ul", { class: "historial__lista" }, ...[...pasos].reverse().map(({ texto, fecha }) => crear("li", {}, `${texto}, ${formatearFecha(fecha)}`))),
  );
}
