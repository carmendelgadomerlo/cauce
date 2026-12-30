// Tarjeta de suplementos de Hoy: un tick por suplemento, con la hora a la que se marcó.
import { crear } from "../dom.js";
import { MOMENTOS } from "../modulos/colecciones.js";
import { contarMarcadas } from "../plan/rutinas.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

export const textoMarcados = (hechos, total) => `${hechos} de ${total}`;

export function crearSuplementos(almacen, { fecha, suplementos }) {
  const recuento = crear("p", { class: "texto-grande", "aria-live": "polite" });
  const actualizar = () => {
    recuento.textContent = textoMarcados(contarMarcadas(suplementos), suplementos.length);
  };

  const grupos = MOMENTOS.flatMap(({ id, nombre }) => {
    const filas = suplementos
      .filter((suplemento) => suplemento.momento === id)
      .map((suplemento) => crearFilaSuplemento(almacen, fecha, suplemento, actualizar));
    return filas.length ? [crear("h3", {}, nombre), crear("ul", { class: "lista" }, ...filas)] : [];
  });

  actualizar();
  return crear(
    "section",
    { class: "tarjeta", "aria-labelledby": "titulo-suplementos" },
    crear("h2", { id: "titulo-suplementos" }, "Suplementos"),
    recuento,
    ...grupos,
  );
}

function crearFilaSuplemento(almacen, fecha, suplemento, alCambiar) {
  const casilla = crear("input", { class: "tarea__casilla", type: "checkbox" });
  const estado = crear("span", { class: "marcado" });
  const actualizar = () => {
    casilla.checked = Boolean(suplemento.hora);
    estado.textContent = suplemento.hora ? `✓ Marcado a las ${suplemento.hora}` : "Sin marcar";
    estado.classList.toggle("marcado--hecho", casilla.checked);
  };

  casilla.addEventListener("change", async () => {
    const anterior = suplemento.hora;
    await intentar(async () => {
      suplemento.hora = await almacen.marcarRutina(fecha, suplemento.clave, casilla.checked);
    });
    actualizar();
    alCambiar();
    // Por si se ha desmarcado sin querer: así no se pierde de vista que ya estaba tomado.
    if (anterior && !suplemento.hora) mostrarMensaje(`«${suplemento.titulo}» desmarcado. Lo habías marcado a las ${anterior}.`);
  });

  actualizar();
  return crear(
    "li",
    {},
    crear(
      "label",
      { class: "tarea" },
      casilla,
      crear(
        "span",
        { class: "tarea__texto" },
        `${suplemento.titulo} `,
        suplemento.detalle ? crear("span", { class: "tarea__detalle" }, `${suplemento.detalle} `) : "",
        crear("span", { class: "tarea__detalle" }, estado),
      ),
    ),
  );
}
