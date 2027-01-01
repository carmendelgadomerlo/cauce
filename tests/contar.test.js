import assert from "node:assert/strict";
import { test } from "node:test";
import { animarMedidas } from "../js/pantallas/contar.js";

/** Un nodo con lo justo, y un reloj que avanza a mano. */
function preparar(reducido) {
  const atributos = new Map();
  const numero = { textContent: "3 h de 10 h", setAttribute: (nombre, valor) => atributos.set(nombre, valor), removeAttribute: (nombre) => atributos.delete(nombre) };
  const barra = { value: 180 };
  let siguiente = null;
  globalThis.matchMedia = () => ({ matches: reducido });
  globalThis.requestAnimationFrame = (accion) => (siguiente = accion);
  const avanzar = (ahora) => {
    const accion = siguiente;
    siguiente = null;
    accion?.(ahora);
  };
  animarMedidas([{ barra, numero, hechos: 180, textoDe: (parte) => `${parte} min` }]);
  return { atributos, numero, barra, avanzar, sigue: () => siguiente !== null };
}

test("los números corren una vez, y mientras tanto se lee el valor final", () => {
  const { atributos, numero, barra, avanzar, sigue } = preparar(false);
  assert.deepEqual([numero.textContent, barra.value], ["3 h de 10 h", 180], "antes de empezar ya está el final");
  avanzar(1000);
  assert.deepEqual([numero.textContent, barra.value, atributos.get("aria-label")], ["0 min", 0, "3 h de 10 h"]);
  avanzar(1200);
  assert.ok(barra.value > 0 && barra.value < 180);
  avanzar(1550);
  assert.deepEqual([numero.textContent, barra.value, atributos.size, sigue()], ["3 h de 10 h", 180, 0, false]);
});

test("con «reducir movimiento» no se mueve nada", () => {
  const { numero, barra, sigue } = preparar(true);
  assert.deepEqual([numero.textContent, barra.value, sigue()], ["3 h de 10 h", 180, false]);
});
