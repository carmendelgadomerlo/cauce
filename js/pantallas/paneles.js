// Panel para apuntar otro tiempo de deporte o de un proyecto. Es un <dialog>: se cierra con Escape y
// devuelve el foco al botón.
import { crear, crearBoton } from "../dom.js";
import { formatearDuracion } from "../plan/duracion.js";
import { abrirVentana, crearControl } from "./editor.js";

// Qué se pregunta en cada módulo. Siempre el total de hoy: así no se suma dos veces.
const APUNTES = {
  deporte: {
    titulo: "Deporte de hoy",
    elegir: "Actividad",
    campo: { id: "cantidad", etiqueta: "¿Cuántos minutos llevas hoy?", tipo: "entero", maximo: 1440, sinMarca: true },
    actual: ({ hechos }) => hechos,
    ayuda: ({ previstos }) => (previstos ? `Hoy tocan ${formatearDuracion(previstos)}.` : "Hoy no estaba previsto, pero cuenta igual."),
    mensaje: (total) => `${formatearDuracion(total)} de deporte hoy.`,
  },
  proyectos: {
    titulo: "Tiempo en un proyecto",
    elegir: "Proyecto",
    campo: { id: "cantidad", etiqueta: "¿Cuánto tiempo llevas hoy?", tipo: "duracion", maximo: 24, sinMarca: true },
    actual: ({ hechos }) => hechos,
    ayuda: ({ hechosTotal }) => (hechosTotal ? `En total llevas ${formatearDuracion(hechosTotal)}.` : ""),
    mensaje: (total) => `${formatearDuracion(total)} de proyecto hoy.`,
  },
};

/** Pregunta cuánto se ha hecho hoy de un deporte o un proyecto. Devuelve { mensaje, deshacer }, o null si se cancela. */
export async function abrirApunte(almacen, modulo, elementos) {
  const { titulo, elegir, campo, actual, ayuda, mensaje } = APUNTES[modulo];
  let deshacer;
  const total = await abrirVentana(titulo, (cerrar) => {
    const opciones = elementos.map(({ id, titulo: nombre }) => ({ id, nombre }));
    const selector = crearControl({ id: "elemento", etiqueta: elegir, tipo: "opcion", opciones }, elementos[0].id);
    const hueco = crear("div", {});
    const pista = crear("p", { class: "texto-suave", "aria-live": "polite" });
    const error = crear("p", { class: "formulario__error", role: "alert" });
    let cantidad;
    const actualizar = () => {
      const elegido = elementos.find(({ id }) => id === selector.leer());
      cantidad = crearControl(campo, actual(elegido));
      hueco.replaceChildren(cantidad.nodo);
      pista.textContent = ayuda(elegido);
    };
    selector.nodo.addEventListener("change", actualizar);
    actualizar();

    const formulario = crear(
      "form",
      { class: "pila" },
      elementos.length > 1 ? selector.nodo : crear("p", {}, elementos[0].titulo),
      hueco,
      pista,
      error,
      crear(
        "div",
        { class: "botones" },
        crear("button", { class: "boton", type: "submit" }, "Guardar"),
        crearBoton("Cancelar", () => cerrar(), "boton boton--secundario"),
      ),
    );
    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const nuevo = cantidad.leer();
      try {
        deshacer = await almacen.apuntar(modulo, selector.leer(), nuevo);
      } catch (fallo) {
        error.textContent = `No he podido guardar. ${fallo.message}`;
        return;
      }
      cerrar({ nuevo });
    });
    return formulario;
  });
  return total ? { mensaje: mensaje(total.nuevo), deshacer } : null;
}
