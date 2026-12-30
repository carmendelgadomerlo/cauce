import assert from "node:assert/strict";
import { test } from "node:test";
import { aClave, diaSemana, esClave, limitesSemana, sumarDias } from "../js/plan/fechas.js";

test("una fecha usa el día del dispositivo, también de madrugada y de noche", () => {
  assert.equal(aClave(new Date(2027, 0, 5, 0, 5)), "2027-01-05");
  assert.equal(aClave(new Date(2027, 0, 5, 23, 55)), "2027-01-05");
});

test("sumar días funciona en los cambios de hora, de mes y de año", () => {
  assert.equal(sumarDias("2027-03-27", 1), "2027-03-28");
  assert.equal(sumarDias("2027-03-28", 1), "2027-03-29");
  assert.equal(sumarDias("2027-10-31", 1), "2027-11-01");
  assert.equal(sumarDias("2026-12-31", 1), "2027-01-01");
  assert.equal(sumarDias("2028-03-01", -1), "2028-02-29");
});

test("la semana va de lunes a domingo", () => {
  assert.equal(diaSemana("2027-01-03"), 7);
  assert.deepEqual(limitesSemana("2027-01-03"), { lunes: "2026-12-28", domingo: "2027-01-03" });
  assert.deepEqual(limitesSemana("2026-12-28"), { lunes: "2026-12-28", domingo: "2027-01-03" });
});

test("rechaza fechas que no existen", () => {
  assert.equal(esClave("2027-02-30"), false);
  assert.equal(esClave("mañana"), false);
  assert.equal(esClave("2027-02-28"), true);
});
