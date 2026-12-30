// Paneles rápidos de Inicio. Son <dialog>: se cierran con Escape y devuelven el foco al botón.
// Cada uno devuelve { mensaje, deshacer }, o null si no ha cambiado nada.
import { crear, crearBoton } from "../dom.js";
import { formatearDuracion } from "../plan/duracion.js";
import { contarMarcadas } from "../plan/rutinas.js";
import { abrirVentana, crearControl } from "./editor.js";
import { NIVELES_ENERGIA } from "./energia.js";
import { intentar } from "./mensajes.js";
import { crearFilaMarcable } from "./rutinas.js";

/** Lista de suplementos o de pasos, para marcar cuál. Cada tick se guarda al momento. */
export async function abrirRutinas(almacen, fecha, titulo, elementos, textoHecho) {
  const antes = Object.fromEntries(elementos.map(({ clave, hora }) => [clave, hora]));
  await abrirVentana(titulo, (cerrar) => {
    const recordatorio = crear("p", { class: "texto-suave", "aria-live": "polite" });
    const filas = elementos.map((elemento) =>
      crearFilaMarcable(almacen, fecha, elemento, {
        textoHecho,
        alCambiar: (anterior) => {
          recordatorio.textContent = anterior && !elemento.hora ? `«${elemento.titulo}» desmarcado. Lo habías marcado a las ${anterior}.` : "";
        },
      }),
    );
    return crear(
      "div",
      { class: "pila" },
      crear("ul", { class: "lista" }, ...filas.map((fila) => fila.nodo)),
      recordatorio,
      crear("div", { class: "botones" }, crearBoton("Listo", () => cerrar())),
    );
  });
  if (elementos.every(({ clave, hora }) => hora === antes[clave])) return null;
  return {
    mensaje: `${titulo}: ${contarMarcadas(elementos)} de ${elementos.length}.`,
    deshacer: () => almacen.ponerRutinas(fecha, antes),
  };
}

export async function abrirEnergia(almacen, fecha, actual) {
  const guardar = async (nivel, cerrar) => {
    if (await intentar(() => almacen.guardarEnergia(fecha, nivel))) cerrar({ nivel });
  };
  const elegido = await abrirVentana("¿Cómo estás de energía?", (cerrar) =>
    crear(
      "div",
      { class: "pila" },
      crear(
        "div",
        { class: "energia" },
        ...NIVELES_ENERGIA.map((nombre, indice) => {
          const boton = crearBoton("", () => guardar(indice + 1, cerrar), "energia__opcion");
          boton.append(crear("span", { class: "energia__numero" }, String(indice + 1)), " ", crear("span", { class: "energia__nombre" }, nombre));
          boton.setAttribute("aria-pressed", String(actual === indice + 1));
          return boton;
        }),
      ),
      crear(
        "div",
        { class: "botones" },
        crearBoton("Cancelar", () => cerrar(), "boton boton--secundario"),
        actual ? crearBoton("Dejar sin marcar", () => guardar(null, cerrar), "boton boton--secundario") : "",
      ),
    ),
  );
  if (!elegido || elegido.nivel === actual) return null;
  const { nivel } = elegido;
  return {
    mensaje: nivel ? `Energía: ${nivel}, ${NIVELES_ENERGIA[nivel - 1].toLowerCase()}.` : "Energía sin marcar.",
    deshacer: () => almacen.guardarEnergia(fecha, actual),
  };
}

// Qué se pregunta en cada módulo. Siempre el total de hoy: así no se suma dos veces.
const APUNTES = {
  libros: {
    titulo: "Páginas de hoy",
    elegir: "Libro",
    campo: { id: "cantidad", etiqueta: "¿Cuántas páginas llevas hoy?", tipo: "entero", maximo: 2000, sinMarca: true },
    actual: ({ leidas }) => leidas,
    ayuda: ({ paginaActual, paginasTotales }) =>
      paginaActual || paginasTotales ? `Vas por la página ${paginaActual}${paginasTotales ? ` de ${paginasTotales}` : ""}.` : "",
    mensaje: (total) => `${total} ${total === 1 ? "página" : "páginas"} hoy.`,
  },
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

/** Pregunta cuánto se ha hecho hoy de un libro, un deporte o un proyecto. */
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
