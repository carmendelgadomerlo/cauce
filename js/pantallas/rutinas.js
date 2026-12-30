// Tarjetas de Hoy con ticks que no suman horas: suplementos y skincare.
import { crear, crearBoton } from "../dom.js";
import { MOMENTOS, RUTINAS_SKINCARE } from "../modulos/colecciones.js";
import { contarMarcadas } from "../plan/rutinas.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

export const textoMarcados = (hechos, total) => `${hechos} de ${total}`;
export const textoPasos = (hechos, total) => `${hechos} de ${total} ${total === 1 ? "paso" : "pasos"}`;

/** Suplementos: por momento del día y con la hora a la vista, para no tomarlos dos veces. */
export function crearSuplementos(almacen, { fecha, suplementos }) {
  const recuento = crearRecuento("texto-grande", suplementos, textoMarcados);
  const crearFilaSuplemento = (suplemento) =>
    crearFilaMarcable(almacen, fecha, suplemento, {
      textoHecho: (hora) => `✓ Marcado a las ${hora}`,
      alCambiar: (anterior) => {
        recuento.actualizar();
        // Por si se ha desmarcado sin querer: así no se pierde de vista que ya estaba tomado.
        if (anterior && !suplemento.hora) {
          mostrarMensaje(`«${suplemento.titulo}» desmarcado. Lo habías marcado a las ${anterior}.`);
        }
      },
    }).nodo;

  return crear(
    "section",
    { class: "tarjeta", "aria-labelledby": "titulo-suplementos" },
    crear("h2", { id: "titulo-suplementos" }, "Suplementos"),
    recuento.nodo,
    ...agrupar(suplementos, MOMENTOS).flatMap(({ nombre, elementos }) => [
      crear("h3", {}, nombre),
      crear("ul", { class: "lista" }, ...elementos.map(crearFilaSuplemento)),
    ]),
  );
}

/** Skincare: una rutina de mañana y otra de noche, cada una con su recuento y «Marcar todo». */
export function crearSkincare(almacen, { fecha, skincare }) {
  return crear(
    "section",
    { class: "tarjeta", "aria-labelledby": "titulo-skincare" },
    crear("h2", { id: "titulo-skincare" }, "Skincare"),
    ...agrupar(skincare, RUTINAS_SKINCARE).map((grupo) => crearRutina(almacen, fecha, grupo)),
  );
}

function crearRutina(almacen, fecha, { id, nombre, elementos: pasos }) {
  const recuento = crearRecuento("", pasos, textoMarcados);
  const filas = pasos.map((paso) =>
    crearFilaMarcable(almacen, fecha, paso, { textoHecho: () => "✓ Hecho", alCambiar: () => actualizar() }),
  );
  const boton = crearBoton(
    "Marcar todo",
    async () => {
      const bien = await intentar(async () => {
        const horas = await almacen.marcarRutinas(fecha, pasos.map((paso) => paso.clave), true);
        pasos.forEach((paso, indice) => {
          paso.hora = horas[indice];
        });
      });
      if (!bien) return;
      for (const fila of filas) fila.actualizar();
      const teniaFoco = document.activeElement === boton;
      actualizar();
      // El botón se apaga: el foco pasa al primer paso para no perderse.
      if (teniaFoco) filas[0].casilla.focus({ preventScroll: true });
    },
    "boton boton--secundario",
  );
  boton.setAttribute("aria-label", `Marcar todo: ${nombre.toLowerCase()}`);

  const actualizar = () => {
    recuento.actualizar();
    boton.disabled = contarMarcadas(pasos) === pasos.length;
  };

  actualizar();
  return crear(
    "div",
    { class: "rutina", role: "group", "aria-labelledby": `titulo-rutina-${id}` },
    crear("div", { class: "rutina__cabecera" }, crear("h3", { id: `titulo-rutina-${id}` }, nombre), recuento.nodo),
    crear("ul", { class: "lista" }, ...filas.map((fila) => fila.nodo)),
    boton,
  );
}

// --- Piezas comunes

/** Separa los elementos por momento del día y quita los grupos vacíos. */
const agrupar = (elementos, momentos) =>
  momentos
    .map(({ id, nombre }) => ({ id, nombre, elementos: elementos.filter((elemento) => elemento.momento === id) }))
    .filter((grupo) => grupo.elementos.length > 0);

function crearRecuento(clase, elementos, texto) {
  const nodo = crear("p", { class: clase, "aria-live": "polite" });
  const actualizar = () => {
    nodo.textContent = texto(contarMarcadas(elementos), elementos.length);
  };
  actualizar();
  return { nodo, actualizar };
}

/** Fila con tick. `alCambiar` recibe la hora que tenía antes. */
export function crearFilaMarcable(almacen, fecha, elemento, { textoHecho, alCambiar }) {
  const casilla = crear("input", { class: "tarea__casilla", type: "checkbox" });
  const estado = crear("span", {});
  const actualizar = () => {
    casilla.checked = Boolean(elemento.hora);
    estado.textContent = elemento.hora ? textoHecho(elemento.hora) : "Sin marcar";
    estado.classList.toggle("marcado--hecho", casilla.checked);
  };

  casilla.addEventListener("change", async () => {
    const anterior = elemento.hora;
    const bien = await intentar(async () => {
      [elemento.hora] = await almacen.marcarRutinas(fecha, [elemento.clave], casilla.checked);
    });
    actualizar();
    if (bien) alCambiar(anterior);
  });

  actualizar();
  const nodo = crear(
    "li",
    {},
    crear(
      "label",
      { class: "tarea" },
      casilla,
      crear(
        "span",
        { class: "tarea__texto" },
        `${elemento.titulo} `,
        elemento.detalle ? crear("span", { class: "tarea__detalle" }, `${elemento.detalle} `) : "",
        crear("span", { class: "tarea__detalle" }, estado),
      ),
    ),
  );
  return { nodo, casilla, actualizar };
}
