import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { ENCUADRES, cuadroDelMes } from "../js/pantallas/cuadros.js";

const existe = (nombre) =>
  [800, 1400].every((ancho) => existsSync(new URL(`../assets/cuadros/${nombre}-${ancho}.jpg`, import.meta.url)));

test("hay un cuadro distinto para cada mes, y otro para la Entrada", () => {
  const nombres = Array.from({ length: 12 }, (_, mes) => cuadroDelMes(new Date(2027, mes, 1)));
  assert.equal(new Set(nombres).size, 12);
  assert.equal(nombres[0], "01");
  assert.equal(nombres[11], "12");
  assert.deepEqual(Object.keys(ENCUADRES).sort(), nombres);
  for (const nombre of [...nombres, "entrada"]) assert.ok(existe(nombre), nombre);
});
