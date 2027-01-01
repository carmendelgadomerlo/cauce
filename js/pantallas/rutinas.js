// Ticks que no suman horas: suplementos y skincare. Los usan Inicio y el apartado de cada módulo.
import { crear, crearBoton, crearIcono } from "../dom.js";
import { MOMENTOS, RUTINAS_SKINCARE } from "../modulos/colecciones.js";
import { contarMarcadas, contarPrevistas } from "../plan/rutinas.js";
import { confirmar } from "./editor.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

export const textoMarcados = (hechos, total) => `${hechos} de ${total}`;
export const textoPasos = (hechos, total) => `${hechos} de ${total} ${total === 1 ? "paso" : "pasos"}`;
/** «1 de 3». Vacío si no hay nada fijo: lo que va por semana lleva su propia cuenta. */
export const textoRecuento = (elementos) => (contarPrevistas(elementos) ? textoMarcados(contarMarcadas(elementos), contarPrevistas(elementos)) : "");

/** Suplementos de hoy, por momento del día y con la hora a la vista, para no tomarlos dos veces. */
export function crearSuplementos(almacen, { fecha, suplementos }, recargar) {
  return crear(
    "section",
    { class: "tarjeta", "aria-labelledby": "titulo-suplementos" },
    crear("h2", { id: "titulo-suplementos" }, "Hoy"),
    crear("p", { class: "texto-grande" }, textoRecuento(suplementos)),
    ...agrupar(suplementos, MOMENTOS).flatMap(({ nombre, elementos }) => [
      crear("h3", {}, nombre),
      crear("ul", { class: "lista" }, ...elementos.map((suplemento) => crearFilaRutina(almacen, fecha, suplemento, recargar))),
    ]),
  );
}

/** Skincare: una rutina de mañana y otra de noche, cada una con su recuento y «Marcar todo». */
export function crearSkincare(almacen, { fecha, skincare }, recargar) {
  return crear(
    "section",
    { class: "tarjeta", "aria-labelledby": "titulo-skincare" },
    crear("h2", { id: "titulo-skincare" }, "Hoy"),
    ...agrupar(skincare, RUTINAS_SKINCARE).map(({ id, nombre, elementos: pasos }) =>
      crear(
        "div",
        { class: "rutina", role: "group", "aria-labelledby": `titulo-rutina-${id}` },
        crear("div", { class: "rutina__cabecera" }, crear("h3", { id: `titulo-rutina-${id}` }, nombre), crear("p", {}, textoRecuento(pasos))),
        crear("ul", { class: "lista" }, ...pasos.map((paso) => crearFilaRutina(almacen, fecha, paso, recargar))),
        crearMarcarTodo(almacen, fecha, pasos, nombre, recargar),
      ),
    ),
  );
}

/** Marca los pasos fijos. Los que van por semana los elige la persona cada día. */
export function crearMarcarTodo(almacen, fecha, todos, nombre, recargar) {
  const pasos = todos.filter(({ porSemana }) => !porSemana);
  if (!pasos.length) return "";
  const boton = crearBoton(
    "Marcar todo",
    async () => {
      const antes = Object.fromEntries(pasos.map(({ clave, hora }) => [clave, hora]));
      if (!(await intentar(() => almacen.marcarRutinas(fecha, Object.keys(antes), true)))) return;
      const foco = [`rutina-${pasos[0].clave}`]; // El botón se apaga: el foco pasa al primer paso.
      recargar(foco);
      mostrarMensaje("Rutina marcada.", async () => {
        await almacen.ponerRutinas(fecha, antes);
        recargar(foco);
      });
    },
    "boton boton--secundario",
  );
  boton.setAttribute("aria-label", `Marcar todo: ${nombre.toLowerCase()}`);
  boton.disabled = contarMarcadas(pasos) === pasos.length;
  return boton;
}

const NOMBRES_GRUPO = {
  manana: "Suplementos de la mañana",
  mediodia: "Suplementos de mediodía",
  tarde: "Suplementos de la tarde",
  noche: "Suplementos de la noche",
  cualquiera: "Suplementos sin hora fija",
};

/**
 * Filas de «Hoy», una por momento. Con uno solo, su propia fila. Con varios, una que se abre, con el tick de
 * cada uno dentro; marcar el grupo entero pregunta antes. `vista.grupos` recuerda los que están abiertos.
 */
export function crearGruposSuplementos(almacen, { fecha, suplementos }, vista, recargar) {
  return agrupar(suplementos, MOMENTOS).map(({ id, elementos }) => ({
    hecha: contarMarcadas(elementos) === elementos.length,
    nodo: elementos.length === 1 ? crearFilaRutina(almacen, fecha, elementos[0], recargar) : crearGrupo(almacen, fecha, { id, elementos }, vista, recargar),
  }));
}

function crearGrupo(almacen, fecha, { id, elementos }, vista, recargar) {
  vista.grupos ??= new Set();
  const nombre = NOMBRES_GRUPO[id];
  const marcadas = contarMarcadas(elementos);
  const todas = marcadas === elementos.length;
  const foco = [`grupo-${id}`];
  const casilla = crear("input", { class: "tarea__casilla", type: "checkbox", "aria-label": `${nombre}: marcar todos`, "data-foco": foco[0] });
  casilla.checked = todas;
  casilla.indeterminate = marcadas > 0 && !todas;
  casilla.addEventListener("change", async () => {
    const marcar = !todas;
    const afectadas = elementos.filter(({ hora }) => Boolean(hora) !== marcar);
    const pregunta = marcar ? `¿Marcar ${afectadas.length === 1 ? "el que falta" : `los ${afectadas.length}`}?` : `¿Desmarcar los ${afectadas.length}?`;
    const volver = () => {
      casilla.checked = todas;
      casilla.indeterminate = marcadas > 0 && !todas;
    };
    if (!(await confirmar(pregunta, `${afectadas.map(({ titulo }) => titulo).join(", ")}.`, marcar ? "Marcar" : "Desmarcar"))) return volver();
    const antes = Object.fromEntries(afectadas.map(({ clave, hora }) => [clave, hora]));
    if (!(await intentar(() => almacen.marcarRutinas(fecha, Object.keys(antes), marcar), volver))) return;
    recargar(foco);
    mostrarMensaje(marcar ? `${nombre}, marcados.` : `${nombre}, sin marcar.`, async () => {
      await almacen.ponerRutinas(fecha, antes);
      recargar(foco);
    });
  });
  const lista = crear("ul", { class: "lista grupo-tomas__lista", id: `tomas-${id}` }, ...elementos.map((uno) => crearFilaRutina(almacen, fecha, uno, recargar)));
  const pintar = () => {
    const abierto = vista.grupos.has(id);
    lista.hidden = !abierto;
    abrir.setAttribute("aria-expanded", String(abierto));
  };
  const abrir = crearBoton("", () => {
    if (!vista.grupos.delete(id)) vista.grupos.add(id);
    pintar();
  }, "grupo-tomas__abrir");
  abrir.append(crear("span", { class: "tarea__texto" }, `${nombre} `, crear("span", { class: "tarea__detalle" }, `${textoMarcados(marcadas, elementos.length)} · ${elementos.map(({ titulo }) => titulo).join(", ")}`)), crearIcono("M6 9l6 6 6-6", "grupo-tomas__flecha"));
  abrir.setAttribute("aria-controls", lista.id);
  abrir.dataset.foco = `abrir-grupo-${id}`;
  pintar();
  return crear("li", { class: "grupo-tomas" }, crear("div", { class: "grupo-tomas__fila" }, casilla, abrir), lista);
}

/** Separa los elementos por momento del día y quita los grupos vacíos. */
const agrupar = (elementos, momentos) =>
  momentos
    .map(({ id, nombre }) => ({ id, nombre, elementos: elementos.filter((elemento) => elemento.momento === id) }))
    .filter((grupo) => grupo.elementos.length > 0);

/** Fila con tick. `focoAlternativo`: a dónde va el foco si la fila desaparece al marcarla. */
export function crearFilaRutina(almacen, fecha, elemento, recargar, focoAlternativo = []) {
  const { clave, modulo, titulo, detalle, momento, prevista, hora, porSemana, estaSemana } = elemento;
  const esSuplemento = modulo === "suplementos";
  const foco = [`rutina-${clave}`, ...focoAlternativo];
  const casilla = crear("input", { class: "tarea__casilla", type: "checkbox", "data-foco": foco[0] });
  casilla.checked = Boolean(hora);

  casilla.addEventListener("change", async () => {
    // Por si se desmarca sin querer: así no se pierde de vista que ya estaba tomado.
    if (hora && esSuplemento && !(await confirmar(`¿Desmarcar «${titulo}»?`, `Lo marcaste a las ${hora}.`, "Desmarcar"))) {
      casilla.checked = true;
      return;
    }
    const marcar = casilla.checked;
    let ahora;
    const volver = () => {
      casilla.checked = !marcar;
    };
    if (!(await intentar(async () => ([ahora] = await almacen.marcarRutinas(fecha, [clave], marcar)), volver))) return;
    recargar(foco);
    if (!marcar || !esSuplemento) return;
    mostrarMensaje(`«${titulo}», marcado a las ${ahora}.`, async () => {
      await almacen.ponerRutinas(fecha, { [clave]: null });
      recargar(foco);
    });
  });

  const cuando = esSuplemento ? (prevista ?? MOMENTOS.find(({ id }) => id === momento).nombre) : "";
  const semana = porSemana ? `${Math.min(estaSemana, porSemana)} de ${porSemana} esta semana` : "";
  const estado = hora ? (esSuplemento ? `✓ Marcado a las ${hora}` : "✓ Hecho") : "";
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
        `${titulo} `,
        crear("span", { class: "tarea__detalle" }, [cuando, detalle, semana].filter(Boolean).join(" · "), " ", estado ? crear("span", { class: "marcado--hecho" }, estado) : ""),
      ),
    ),
  );
}
