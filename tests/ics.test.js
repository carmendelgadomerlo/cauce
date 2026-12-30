import assert from "node:assert/strict";
import { test } from "node:test";
import { crearIcs } from "../js/plan/ics.js";

const CITA = { id: "c1", titulo: "Revisión", fecha: "2027-01-15", hora: "09:05" };
const AHORA = new Date(Date.UTC(2027, 0, 6, 9, 30, 15));
const lineas = (evento) => crearIcs(evento, AHORA).replaceAll("\r\n ", "").split("\r\n");

test("una cita con hora va en hora local de España, en verano y en invierno", () => {
  assert.ok(lineas(CITA).includes("DTSTART;TZID=Europe/Madrid:20270115T090500"));
  assert.ok(lineas({ ...CITA, fecha: "2027-07-15" }).includes("DTSTART;TZID=Europe/Madrid:20270715T090500"));
  const texto = crearIcs(CITA, AHORA);
  // Horario de verano desde el último domingo de marzo, y de invierno desde el último de octubre.
  assert.match(texto, /BEGIN:DAYLIGHT\r\nTZOFFSETFROM:\+0100\r\nTZOFFSETTO:\+0200[\s\S]*BYMONTH=3;BYDAY=-1SU/);
  assert.match(texto, /BEGIN:STANDARD\r\nTZOFFSETFROM:\+0200\r\nTZOFFSETTO:\+0100[\s\S]*BYMONTH=10;BYDAY=-1SU/);
  assert.ok(lineas(CITA).includes("DTSTAMP:20270106T093015Z"));
});

test("sin hora ocupa el día entero, y un plazo llega hasta su último día", () => {
  const unDia = lineas({ ...CITA, hora: null, fecha: "2026-12-31" });
  assert.ok(unDia.includes("DTSTART;VALUE=DATE:20261231") && unDia.includes("DTEND;VALUE=DATE:20270101"));
  const plazo = lineas({ ...CITA, hora: null, fecha: "2027-02-20", fin: "2027-02-28", avisos: [7, 30] });
  assert.ok(plazo.includes("DTEND;VALUE=DATE:20270301"));
  assert.ok(plazo.includes("TRIGGER:-P6DT15H") && plazo.includes("TRIGGER:-P29DT15H"));
});

test("escapa el texto y no deja colar otras líneas", () => {
  const evento = lineas({ ...CITA, titulo: "Uno, dos; tres\\\r\nEND:VEVENT", nota: "a\nb" });
  assert.ok(evento.includes("SUMMARY:Uno\\, dos\\; tres\\\\\\nEND:VEVENT"));
  assert.ok(evento.includes("DESCRIPTION:a\\nb"));
  assert.equal(evento.filter((linea) => linea === "END:VEVENT").length, 1);
});

test("la nota solo va si se pasa, y ninguna línea supera 75 bytes", () => {
  assert.ok(!crearIcs(CITA).includes("DESCRIPTION:\r\n") && !lineas({ ...CITA, hora: null }).some((linea) => linea.startsWith("DESCRIPTION")));
  const largo = crearIcs({ ...CITA, titulo: "ñandú 🏔️ ".repeat(20) });
  for (const linea of largo.split("\r\n")) assert.ok(Buffer.byteLength(linea) <= 75, linea);
  assert.ok(largo.replaceAll("\r\n ", "").includes("ñandú 🏔️ ".repeat(20)));
});
