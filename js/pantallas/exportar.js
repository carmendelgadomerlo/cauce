// Descargar archivos y pasar una cita o una renovación al calendario del móvil.
import { crear, crearBoton } from "../dom.js";
import { crearIcs } from "../plan/ics.js";
import { abrirVentana } from "./editor.js";
import { mostrarMensaje } from "./mensajes.js";

/** `contenido`: un texto o un Blob. */
export function descargar(contenido, nombre, tipo) {
  const direccion = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const enlace = crear("a", { href: direccion, download: nombre });
  enlace.click();
  // Se espera un poco para que el navegador empiece la descarga.
  setTimeout(() => URL.revokeObjectURL(direccion), 1000);
}

/** Pregunta si se incluye la nota y descarga el .ics. `evento`: lo que recibe `crearIcs`. */
export function abrirExportar(evento) {
  const { titulo, fecha, hora, nota, avisos = [] } = evento;
  const aviso = hora
    ? "Te avisará una hora antes."
    : avisos.length
      ? `Te avisará ${new Intl.ListFormat("es-ES").format(avisos.map((dias) => (dias === 0 ? "ese día" : dias === 1 ? "el día antes" : `${dias} días antes`)))}.`
      : "Va sin aviso. Puedes ponerlo en tu calendario.";
  return abrirVentana("Añadir al calendario del móvil", (cerrar) => {
    const conNota = crear("input", { class: "tarea__casilla", type: "checkbox" });
    return crear(
      "div",
      { class: "pila" },
      crear("p", {}, `Descargo «${titulo}» en un archivo. Ábrelo y tu calendario la añadirá. ${aviso}`),
      crear("p", { class: "texto-suave" }, "Cauce no manda avisos; el calendario del móvil, sí."),
      nota ? crear("label", { class: "casilla" }, conNota, "Incluir también la nota") : "",
      crear(
        "div",
        { class: "botones" },
        crearBoton("Descargar", () => {
          // El nombre del archivo no lleva el título, por si es algo privado.
          descargar(crearIcs({ ...evento, nota: conNota.checked ? nota : "" }), `cauce-${fecha}.ics`, "text/calendar");
          mostrarMensaje("Archivo descargado.");
          cerrar();
        }),
        crearBoton("Cancelar", () => cerrar(), "boton boton--secundario"),
      ),
    );
  });
}

/** Una cita como evento. Si no tiene hora, avisa el día antes. */
export const eventoDeCita = ({ id, titulo, fecha, hora, nota }) => ({ id, titulo, fecha, hora, nota, avisos: hora ? [] : [1] });

export const eventoDeRenovacion = ({ id, nombre, fecha, fin, antelacion, nota }) => ({ id, titulo: nombre, fecha, fin, avisos: [Number(antelacion)], nota });
