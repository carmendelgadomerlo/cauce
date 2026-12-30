// Textos de los recordatorios: cuánto queda y en qué estado está cada uno.
import { crear } from "../dom.js";
import { diaClave, diasHasta, estadoDe } from "../plan/renovaciones.js";
import { deClave } from "../plan/fechas.js";

const formatoCorto = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long" });
const formatoLargo = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric" });

export const ESTADOS = {
  adelante: "Más adelante",
  cerca: "Se acerca",
  hoy: "Hoy",
  abierto: "Plazo abierto",
  pasada: "Fecha pasada",
  "sin-fecha": "Sin fecha",
  hecha: "Hecho",
};

/** «12 de enero» o, si es de otro año, «12 de enero de 2028». */
const fechaCorta = (clave, hoy) =>
  (clave.slice(0, 4) === hoy.slice(0, 4) || Math.abs(diasHasta(clave, hoy)) < 180 ? formatoCorto : formatoLargo).format(deClave(clave));

/** «Hoy», «Mañana», «13 días», «2 meses» o «Hace 3 días». */
function textoFalta(clave, hoy) {
  const dias = diasHasta(clave, hoy);
  if (dias === 0) return "Hoy";
  if (dias === 1) return "Mañana";
  if (dias === -1) return "Ayer";
  const cuantos = Math.abs(dias);
  const [numero, singular, plural] =
    cuantos <= 60 ? [cuantos, "día", "días"] : cuantos < 720 ? [Math.round(cuantos / 30.4), "mes", "meses"] : [Math.round(cuantos / 365.25), "año", "años"];
  const texto = `${numero} ${numero === 1 ? singular : plural}`;
  return dias < 0 ? `Hace ${texto}` : texto;
}

function verboDe({ fin }, dia, hoy) {
  const pasada = dia < hoy;
  return !fin ? (pasada ? "Venció" : "Vence") : dia === fin ? (pasada ? "Cerró" : "Cierra") : "Abre";
}

/** «vence en 12 días», «vence mañana» o «venció hace 3 días». */
export function textoCuanto(renovacion, hoy) {
  const dia = diaClave(renovacion, hoy);
  const falta = textoFalta(dia, hoy);
  return `${verboDe(renovacion, dia, hoy)} ${diasHasta(dia, hoy) > 1 ? "en " : ""}${falta}`.toLowerCase();
}

/** «Vence el 12 de enero», «Abre el 18 de enero» o «Cierra el 1 de febrero». */
export function textoRenovacion(renovacion, hoy) {
  const { fecha, fin } = renovacion;
  if (!fecha) return "pendiente de poner fecha";
  const dia = diaClave(renovacion, hoy);
  const verbo = verboDe(renovacion, dia, hoy);
  return `${verbo} ${dia === hoy ? "hoy" : `el ${fechaCorta(dia, hoy)}`}${fin && dia === fecha && fecha !== fin ? ` y cierra el ${fechaCorta(fin, hoy)}` : ""}`;
}

/** Cuánto queda, en una etiqueta. El color solo refuerza lo que ya dice el texto. */
export function crearInsignia(renovacion, hoy) {
  const estado = estadoDe(renovacion, hoy);
  if (estado === "sin-fecha") return "";
  const cerca = ["cerca", "hoy", "abierto", "pasada"].includes(estado);
  return crear("span", { class: cerca ? "insignia insignia--cerca" : "insignia" }, textoFalta(diaClave(renovacion, hoy), hoy));
}
