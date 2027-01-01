// El texto se lee sobre cualquier cuadro. En vez de mirar los doce, se calcula el peor caso: un cuadro
// del todo negro o del todo blanco bajo el velo. Si ahí llega a 4,5:1, llega en todos.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const leer = (archivo) => readFileSync(new URL(`../css/${archivo}.css`, import.meta.url), "utf8");
const variables = leer("variables").split("@supports")[0];
const valor = (nombre) => new RegExp(`--${nombre}:\\s*([^;]+);`).exec(variables)[1];
const color = (nombre) => valor(nombre).match(/[0-9a-f]{2}/gi).map((par) => parseInt(par, 16));
/** «rgb(255 253 249 / 0.64)» → [[255, 253, 249], 0.64]. */
const conAlfa = (nombre) => {
  const [, ...numeros] = /rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/.exec(valor(nombre)).map(Number);
  return [numeros.slice(0, 3), numeros[3]];
};
const mezclar = (encima, alfa, debajo) => encima.map((canal, indice) => canal * alfa + debajo[indice] * (1 - alfa));
const luz = (rgb) => {
  const [r, g, b] = rgb.map((canal) => (canal / 255 <= 0.04045 ? canal / 255 / 12.92 : ((canal / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (uno, otro) => {
  const [clara, oscura] = [luz(uno), luz(otro)].sort((a, b) => b - a);
  return (clara + 0.05) / (oscura + 0.05);
};

const CUADROS = { negro: [0, 0, 0], blanco: [255, 255, 255] };
const fondoCon = (cuadro) => mezclar(color("marfil"), Number(valor("velo")), cuadro);

test("sobre el fondo, el texto ciruela llega a 4,5:1 con cualquier cuadro", () => {
  for (const [nombre, cuadro] of Object.entries(CUADROS)) assert.ok(contraste(color("ciruela"), fondoCon(cuadro)) >= 4.5, nombre);
});

test("en las tarjetas y en la barra, también llega el texto secundario", () => {
  for (const capa of ["fondo-tarjeta", "fondo-barra"]) {
    const [crema, alfa] = conAlfa(capa);
    for (const [nombre, cuadro] of Object.entries(CUADROS)) {
      for (const texto of ["ciruela", "lirio", "hoja"]) {
        const logrado = contraste(color(texto), mezclar(crema, alfa, fondoCon(cuadro)));
        assert.ok(logrado >= 4.5, `${texto} en ${capa} sobre ${nombre}: ${logrado.toFixed(2)}`);
      }
    }
  }
});

test("sin transparencia, las tarjetas y la barra son opacas", () => {
  const resto = leer("variables").split("@supports")[1];
  for (const capa of ["fondo-tarjeta", "fondo-barra"]) assert.equal(resto.match(new RegExp(`--${capa}: var\\(--nata\\)`, "g")).length, 2, capa);
});
