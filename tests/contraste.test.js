// El texto se lee sobre los 12 cuadros. Se calcula con los colores medidos de cada uno, en su zona más oscura y
// en la más clara (tests/ayudas/colores-cuadros.json), y con el velo y el cristal que le tocan.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { VELOS } from "../js/pantallas/cuadros.js";

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), "utf8");
const MEDIDOS = Object.entries(JSON.parse(leer("ayudas/colores-cuadros.json"))).sort();
const [variables, resto] = leer("../css/variables.css").split("@supports");
const valor = (nombre) => new RegExp(`--${nombre}:\\s*([^;]+);`).exec(variables)[1];
const color = (nombre) => {
  const otra = /^var\(--([\w-]+)\)$/.exec(valor(nombre));
  return otra ? color(otra[1]) : valor(nombre).match(/[0-9a-f]{2}/gi).map((par) => parseInt(par, 16));
};
/** Todos los «rgb(255 253 249 / 0.4)» de un valor, como [[255, 253, 249], 0.4]. */
const conAlfa = (texto) => [...texto.matchAll(/rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/g)].map(([, r, g, b, alfa]) => [[r, g, b].map(Number), Number(alfa)]);
const mezclar = (encima, alfa, debajo) => encima.map((canal, indice) => canal * alfa + debajo[indice] * (1 - alfa));
/** Como `saturate()` en CSS. */
const saturar = ([r, g, b], cuanto) => {
  const gris = 0.213 * r + 0.715 * g + 0.072 * b;
  return [r, g, b].map((canal) => Math.min(255, Math.max(0, gris + (canal - gris) * cuanto)));
};
const luz = (rgb) => {
  const [r, g, b] = rgb.map((canal) => (canal / 255 <= 0.04045 ? canal / 255 / 12.92 : ((canal / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (uno, otro) => {
  const [clara, oscura] = [luz(uno), luz(otro)].sort((a, b) => b - a);
  return (clara + 0.05) / (oscura + 0.05);
};
const llega = (texto, fondo, donde) => {
  const logrado = contraste(texto, fondo);
  assert.ok(logrado >= 4.5, `${donde}: ${logrado.toFixed(2)}`);
};

/** El fondo de la app en las dos zonas de cada cuadro: [dónde, color]. */
const FONDOS = MEDIDOS.flatMap(([mes, cuadro]) =>
  ["oscuro", "claro"].map((zona) => [`cuadro ${mes}, lo más ${zona}`, mezclar(color("marfil"), VELOS[mes] ?? Number(valor("velo")), cuadro[zona])]),
);

test("los colores medidos son los de los cuadros de ahora", () => {
  assert.equal(MEDIDOS.length, 12);
  for (const [mes, { huella }] of MEDIDOS) {
    const archivo = readFileSync(new URL(`../assets/cuadros/${mes}-1400.jpg`, import.meta.url));
    assert.equal(createHash("sha256").update(archivo).digest("hex"), huella, `el cuadro ${mes} ha cambiado: mídelo con tests/ayudas/medir-cuadros.js`);
  }
});

test("sobre el fondo, el texto llega a 4,5:1 en los 12 cuadros", () => {
  for (const [donde, fondo] of FONDOS) llega(color("color-texto"), fondo, donde);
});

test("en las tarjetas y en la barra llega todo el texto, también el secundario", () => {
  const cuanto = Number(/saturate\(([\d.]+)\)/.exec(valor("cristal"))[1]);
  for (const capa of ["fondo-tarjeta", "fondo-barra"]) {
    // De un degradado cuenta su parte más transparente. En el móvil no hay desenfoque ni saturación.
    const [crema, alfa] = conAlfa(valor(capa)).sort(([, una], [, otra]) => una - otra)[0];
    for (const [donde, fondo] of FONDOS) {
      for (const debajo of [fondo, saturar(fondo, cuanto)]) {
        for (const texto of ["color-texto", "color-texto-suave", "color-enlace", "color-hecho-texto"]) llega(color(texto), mezclar(crema, alfa, debajo), `${texto} en ${capa}, ${donde}`);
      }
    }
  }
});

test("en la cabecera, el saludo, la frase y la fecha llegan sobre lo más claro de cada cuadro", () => {
  const velo = [42, 33, 52];
  for (const [mes, { claro }] of MEDIDOS) {
    const aclarado = claro.map((canal) => canal * Number(valor("luz-cuadro")));
    assert.ok(Math.max(...aclarado) < 250, `el cuadro ${mes} se quema`);
    for (const capa of ["velo-cabecera", "velo-fecha"]) llega(color("papel"), mezclar(velo, Number(valor(capa)), aclarado), `${capa}, cuadro ${mes}`);
  }
});

test("sin transparencia, las tarjetas y la barra son opacas", () => {
  for (const capa of ["fondo-tarjeta", "fondo-barra"]) assert.equal(resto.match(new RegExp(`--${capa}: var\\(--nata\\)`, "g")).length, 2, capa);
});
