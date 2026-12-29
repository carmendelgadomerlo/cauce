// Controles que comparten Primeros pasos, Mis módulos y Ajustes.
import { crear } from "../dom.js";
import { MODULOS } from "../modulos/catalogo.js";
import { formatearDuracion } from "../plan/duracion.js";

const MINUTOS_POR_OPCION = 30;
const HORAS_MAXIMAS = 12;

/** Lista de módulos con interruptor. Cambia `preferencias.modulos` al pulsar. */
export function crearListaModulos(preferencias) {
  return crear("ul", { class: "lista" }, ...MODULOS.map((modulo) => crearModulo(modulo, preferencias.modulos)));
}

function crearModulo({ id, nombre, descripcion, fijo }, activos) {
  const control = crear("input", { class: "interruptor__control", type: "checkbox", role: "switch" });
  control.checked = Boolean(fijo) || activos.has(id);
  control.disabled = Boolean(fijo);
  control.addEventListener("change", () => {
    if (control.checked) activos.add(id);
    else activos.delete(id);
  });
  return crear(
    "li",
    {},
    crear(
      "label",
      { class: "interruptor" },
      crear("span", { class: "interruptor__nombre" }, `${nombre} `, crear("span", { class: "interruptor__detalle" }, descripcion)),
      crear("span", { class: "interruptor__estado", "aria-hidden": "true" }),
      control,
    ),
  );
}

/** Tarjeta para elegir el máximo de horas al día. */
export function crearHorasMaximas(preferencias) {
  const selector = crear("select", { class: "campo", id: "horas-maximas", "aria-describedby": "ayuda-horas" });
  for (let minutos = MINUTOS_POR_OPCION; minutos <= HORAS_MAXIMAS * 60; minutos += MINUTOS_POR_OPCION) {
    selector.append(crear("option", { value: minutos }, formatearDuracion(minutos)));
  }
  selector.value = preferencias.maximoDiario;
  selector.addEventListener("change", () => {
    preferencias.maximoDiario = Number(selector.value);
  });
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, crear("label", { for: "horas-maximas" }, "Horas máximas al día")),
    crear("p", { id: "ayuda-horas" }, "Tu plan nunca pondrá más horas que estas en un mismo día."),
    selector,
  );
}
