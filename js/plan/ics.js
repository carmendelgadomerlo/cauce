// Archivos .ics, para añadir una cita o una renovación al calendario del móvil.
// Formato: RFC 5545. Las líneas acaban en \r\n y no pasan de 75 bytes.
import { sumarDias } from "./fechas.js";

const ZONA = "Europe/Madrid";
// Cambio de hora en España: último domingo de marzo y de octubre.
const VTIMEZONE = [
  "BEGIN:VTIMEZONE",
  `TZID:${ZONA}`,
  "BEGIN:DAYLIGHT",
  "TZOFFSETFROM:+0100",
  "TZOFFSETTO:+0200",
  "TZNAME:CEST",
  "DTSTART:19700329T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
  "END:DAYLIGHT",
  "BEGIN:STANDARD",
  "TZOFFSETFROM:+0200",
  "TZOFFSETTO:+0100",
  "TZNAME:CET",
  "DTSTART:19701025T030000",
  "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
  "END:STANDARD",
  "END:VTIMEZONE",
];

const escapar = (texto) =>
  texto
    .replace(/\\/g, "\\\\")
    .replace(/[;,]/g, (signo) => `\\${signo}`)
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/[\u0000-\u001f\u007f]/g, "");

/** Parte una línea larga sin cortar ninguna letra: las siguientes empiezan por un espacio. */
function plegar(linea) {
  const partes = [""];
  let ocupado = 0;
  for (const letra of linea) {
    const bytes = new TextEncoder().encode(letra).length;
    if (ocupado + bytes > 74) {
      partes.push("");
      ocupado = 0;
    }
    partes[partes.length - 1] += letra;
    ocupado += bytes;
  }
  return partes.join("\r\n ");
}

const fechaIcs = (clave) => clave.replaceAll("-", "");
const alarma = (titulo, antes) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapar(titulo)}`, `TRIGGER:${antes}`, "END:VALARM"];
/** Aviso a las 9:00 de tantos días antes. En un evento de todo el día se cuenta desde las 0:00. */
const avisoDiasAntes = (dias) => (dias === 0 ? "PT9H" : dias === 1 ? "-PT15H" : `-P${dias - 1}DT15H`);

/**
 * Evento con `titulo`, `fecha`, `hora` o null, `fin` (último día, si dura varios), `avisos` en días
 * y `nota`, que solo se pasa si la persona ha elegido incluirla.
 */
export function crearIcs({ id, titulo, fecha, hora = null, fin = null, avisos = [], nota = "" }, ahora = new Date()) {
  const cuando = hora
    ? [`DTSTART;TZID=${ZONA}:${fechaIcs(fecha)}T${hora.replace(":", "")}00`]
    : // El final de un evento de todo el día no se incluye: es el día siguiente.
      [`DTSTART;VALUE=DATE:${fechaIcs(fecha)}`, `DTEND;VALUE=DATE:${fechaIcs(sumarDias(fin ?? fecha, 1))}`];
  const alarmas = hora ? [alarma(titulo, "-PT1H")] : avisos.map((dias) => alarma(titulo, avisoDiasAntes(dias)));
  const lineas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Cauce//ES",
    "CALSCALE:GREGORIAN",
    ...(hora ? VTIMEZONE : []),
    "BEGIN:VEVENT",
    `UID:${id}-${fechaIcs(fecha)}@cauce`,
    `DTSTAMP:${ahora.toISOString().replace(/[-:]|\.\d+/g, "")}`,
    ...cuando,
    `SUMMARY:${escapar(titulo)}`,
    ...(nota ? [`DESCRIPTION:${escapar(nota)}`] : []),
    ...alarmas.flat(),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lineas.map(plegar).join("\r\n")}\r\n`;
}
