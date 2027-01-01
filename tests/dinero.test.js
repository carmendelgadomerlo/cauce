import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calcularEje,
  calcularSerie,
  escribirEuros,
  formatearEuros,
  leerImporte,
  pareceNumeroBancario,
  porcentajes,
  recortarSerie,
  repartirPorTipos,
  resumirDinero,
  saldoEn,
  totalEn,
} from "../js/plan/dinero.js";

const limpio = (texto) => texto.replace(/\s/g, " ");

test("entiende los importes como se escriben", () => {
  const casos = {
    "1.500,50": 150050, "1500,5": 150050, "1500.50": 150050, "1,500.50": 150050, "1 500,50": 150050, "1 500": 150000, "1500": 150000,
    "1500,50 €": 150050, "€ 12": 1200, "12 euros": 1200, "0": 0, "0,00": 0, ",5": 50, "0.07": 7, "1.234.567,89": 123456789,
    "1.234.567": 123456700, "12.345": 1234500, "007": 700, "１２,５": 1250, "100.000.000,00": 1e10,
  };
  for (const [texto, centimos] of Object.entries(casos)) assert.deepEqual(leerImporte(texto), { centimos }, texto);
  for (const vacio of ["", "  ", "€", null, undefined]) assert.deepEqual(leerImporte(vacio), { centimos: null });
});

test("si un importe se puede entender de dos formas, lo pregunta", () => {
  assert.deepEqual(leerImporte("1.500"), { opciones: [150000, 150] });
  assert.deepEqual(leerImporte("1,500"), { opciones: [150000, 150] });
  assert.deepEqual(leerImporte("12,340 €"), { opciones: [1234000, 1234] });
  assert.deepEqual(leerImporte("1,505"), { opciones: [150500] });
});

test("lo que no es un importe claro no se adivina", () => {
  const malos = ["hola", "12a", "1.50,5", "1.2.3", "1,5,0", "15.00.00", "1500,505", "0,500", "1.500,505", "1500,", ".", "1e5", "12 34", "1 500 5", "--5", "5-", "-5", "100.000.000,01", "9".repeat(400), "1/2", "=1+1"];
  for (const texto of malos) assert.ok(leerImporte(texto).fallo, texto);
  assert.match(leerImporte("-5").fallo, /Deuda/);
  assert.deepEqual(leerImporte("-5,50", { conSigno: true }), { centimos: -550 });
  assert.ok(Object.is(leerImporte("-0", { conSigno: true }).centimos, 0));
});

test("todos los céntimos van y vuelven sin errores de redondeo", () => {
  for (const centimos of [0, 1, 7, 10, 29, 57, 58, 99, 100, 110, 115, 1999, 2001, 435, 8165, 100_000_099, 9_999_999_999, 1e10]) {
    assert.deepEqual(leerImporte(escribirEuros(centimos)), { centimos });
    assert.deepEqual(leerImporte(formatearEuros(centimos)), { centimos });
  }
  for (let centimos = 0; centimos < 20_000; centimos += 1) assert.equal(leerImporte(escribirEuros(centimos)).centimos, centimos);
  // 0,10 + 0,20 son 0,30.
  const cuentas = ["a", "b"].map((id) => ({ id, nombre: id, tipo: "cuentas", aportado: null, nota: "", cerrada: null }));
  assert.equal(totalEn({ cuentas, saldos: { "2027-01-01": { a: { saldo: 10 }, b: { saldo: 20 } } } }, "2027-01-01"), 30);
});

test("los importes se escriben con puntos, y las diferencias con su signo", () => {
  assert.equal(limpio(formatearEuros(150050)), "1.500,50 €");
  assert.equal(limpio(formatearEuros(23000, true)), "+230,00 €");
  assert.equal(limpio(formatearEuros(-9000, true)), "−90,00 €");
  assert.equal(limpio(formatearEuros(0, true)), "0,00 €");
});

test("reconoce lo que parece un número de cuenta o de tarjeta", () => {
  // Inventados: ninguno es de verdad.
  for (const texto of ["ES00 0000 0000 0000 0000 0000", "mi cuenta es0000000000000000000000", "ES00-0000-0000-00-0000000000", "0000 0000 0000 0000", "tarjeta 0000-0000-0000-0000 azul", "00000000000000000000", "DE00 0000 0000 0000 0000 00"]) {
    assert.ok(pareceNumeroBancario(texto), texto);
  }
  for (const texto of ["Cuenta de ahorro", "Hucha 2026", "Fondo 500 desde 01/02/2027", "Plan 2030-2040", "Cuenta MY2026 cuenta de ahorro compartida", "600 000 000", "", undefined]) {
    assert.ok(!pareceNumeroBancario(texto), String(texto));
  }
});

// --- Saldos

const HOY = "2027-06-15";
const cuenta = (id, cambios = {}) => ({ id, nombre: id.toUpperCase(), tipo: "cuentas", aportado: null, nota: "", cerrada: null, ...cambios });
const dia = (saldos) => Object.fromEntries(Object.entries(saldos).map(([id, saldo]) => [id, { saldo, movimiento: 0 }]));

test("el total usa el último saldo de cada cuenta y las deudas restan", () => {
  const datos = { cuentas: [cuenta("a"), cuenta("b"), cuenta("d", { tipo: "deuda" })], saldos: { "2027-03-01": dia({ a: 1000, b: 500, d: 300 }), "2027-04-01": dia({ a: 1200 }) } };
  assert.equal(totalEn(datos, "2027-02-01"), 0);
  assert.equal(totalEn(datos, "2027-03-15"), 1200);
  assert.equal(totalEn(datos, HOY), 1400);
  assert.deepEqual(saldoEn(datos.saldos, "b", HOY), { dia: "2027-03-01", saldo: 500, movimiento: 0 });
});

test("una cuenta nueva y una cerrada se marcan en la línea", () => {
  const datos = { cuentas: [cuenta("a"), cuenta("b"), cuenta("c", { cerrada: "2027-05-20" })], saldos: { "2027-03-01": dia({ a: 1000, c: 50 }), "2027-04-01": dia({ a: 1000, b: 700, c: 50 }), "2027-05-01": dia({ a: 1100, b: 700, c: 60 }) } };
  assert.deepEqual(calcularSerie(datos, HOY), [
    { dia: "2027-03-01", total: 1050, nuevas: [], cerradas: [] },
    { dia: "2027-04-01", total: 1750, nuevas: ["B"], cerradas: [] },
    { dia: "2027-05-01", total: 1860, nuevas: [], cerradas: [] },
    { dia: "2027-05-20", total: 1800, nuevas: [], cerradas: ["C"] },
  ]);
  assert.deepEqual(resumirDinero(datos, HOY), { total: 1800, cambio: 110, dia: "2027-05-01" });
});

test("sin datos, o con uno solo, no se inventa ningún cambio", () => {
  assert.deepEqual(resumirDinero({ cuentas: [], saldos: {} }, HOY), { total: 0, cambio: null, dia: null });
  assert.deepEqual(calcularSerie({ cuentas: [], saldos: {} }, HOY), []);
  const uno = { cuentas: [cuenta("a"), cuenta("b")], saldos: { "2027-03-01": dia({ a: 1000 }), "2027-06-10": dia({ b: 5 }) } };
  // Estrenar «B» no pone al día lo demás: las cifras siguen siendo de marzo.
  assert.deepEqual(resumirDinero(uno, HOY), { total: 1005, cambio: null, dia: "2027-03-01" });
});

test("los periodos empiezan con lo que había entonces", () => {
  const serie = ["2026-05-01", "2026-11-01", "2027-02-01", "2027-06-01"].map((uno, indice) => ({ dia: uno, total: indice, nuevas: [], cerradas: [] }));
  assert.deepEqual(recortarSerie(serie, 6, HOY).map(({ dia, total, arrastrado }) => [dia, total, arrastrado]), [["2026-12-15", 1, true], ["2027-02-01", 2, undefined], ["2027-06-01", 3, undefined]]);
  assert.equal(recortarSerie(serie, 0, HOY).length, 4);
  assert.deepEqual(recortarSerie(serie.slice(0, 1), 6, HOY), []);
});

test("los porcentajes suman 100 y las deudas van aparte", () => {
  for (const valores of [[1, 1, 1], [1, 1, 1, 1, 1, 1], [999, 1], [10, 20, 70], [1], [33333, 33333, 33334, 7]]) {
    assert.equal(porcentajes(valores).reduce((suma, uno) => suma + uno), 100, valores.join());
  }
  assert.deepEqual(porcentajes([0, 0]), [0, 0]);
  const datos = { cuentas: [cuenta("a"), cuenta("b", { tipo: "cripto" }), cuenta("v", { tipo: "efectivo" }), cuenta("d", { tipo: "deuda" })], saldos: { "2027-03-01": dia({ a: 2, b: 1, v: 0, d: 900 }) } };
  assert.deepEqual(repartirPorTipos(datos, ["cuentas", "cripto", "efectivo", "deuda"], HOY), { tipos: [{ tipo: "cuentas", total: 2, porcentaje: 67 }, { tipo: "cripto", total: 1, porcentaje: 33 }], deudas: 900 });
});

test("el eje no exagera los cambios pequeños y dice si no empieza en cero", () => {
  for (const valores of [[0, 0], [100000, 100100], [0, 5000], [820000, 790000], [-5000, 3000], [-9000, -8000], [5, 5], [1e10, 9e9], [30000, 90000]]) {
    const { minimo, maximo, marcas, desdeCero } = calcularEje(valores);
    assert.ok(minimo <= Math.min(...valores) && maximo >= Math.max(...valores), valores.join());
    assert.ok(maximo - minimo >= Math.max(...valores.map(Math.abs)) / 5, "abarca una quinta parte");
    assert.ok(marcas.length >= 2 && marcas.length <= 6, `${valores}: ${marcas}`);
    assert.equal(desdeCero, marcas.includes(0));
  }
  assert.equal(calcularEje([30000, 90000]).desdeCero, true);
  assert.equal(calcularEje([820000, 790000]).desdeCero, false);
});
