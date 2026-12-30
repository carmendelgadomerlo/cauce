import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";
import {
  conDias, deshacerHecha, estadoDe, marcarHecha, ocurrencias, proximaSinPasar, recordatoriosDeInicio, siguienteDe, sumarMeses, totalMensual,
} from "../js/plan/renovaciones.js";

const HOY = "2027-01-06";
const crear = (datos) =>
  conDias({ fin: null, categoria: "otros", repeticion: "no", anios: 0, antelacion: "30", importe: 0, hecha: false, historial: [], ...datos });

/** Fechas al marcarla como hecha varias veces, aceptando siempre la propuesta. */
function repetir(renovacion, veces) {
  const fechas = [];
  for (let vez = 0; vez < veces; vez += 1) {
    marcarHecha(renovacion, HOY, siguienteDe(renovacion));
    fechas.push(renovacion.fecha);
  }
  return fechas;
}

test("el día 31 se ajusta en los meses cortos y después vuelve", () => {
  const una = crear({ fecha: "2027-01-31", repeticion: "1" });
  assert.deepEqual(repetir(una, 4), ["2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31"]);
});

test("el 29 de febrero vuelve en los años bisiestos", () => {
  const una = crear({ fecha: "2028-02-29", repeticion: "anios", anios: 1 });
  assert.deepEqual(repetir(una, 4), ["2029-02-28", "2030-02-28", "2031-02-28", "2032-02-29"]);
});

test("pasa de año y admite cada 3, 6 y 12 meses, y cada varios años", () => {
  const siguiente = (repeticion, anios = 0) => siguienteDe(crear({ fecha: "2026-11-15", repeticion, anios })).fecha;
  assert.deepEqual(["1", "3", "6", "12"].map((una) => siguiente(una)), ["2026-12-15", "2027-02-15", "2027-05-15", "2027-11-15"]);
  assert.equal(siguiente("anios", 10), "2036-11-15");
  assert.equal(siguienteDe(crear({ fecha: "2026-11-15" })), null);
  assert.equal(sumarMeses("2026-12-31", 2), "2027-02-28");
});

test("un periodo se mueve entero y cada extremo recuerda su día", () => {
  const una = crear({ fecha: "2027-01-15", fin: "2027-01-31", repeticion: "1" });
  assert.deepEqual(siguienteDe(una), { fecha: "2027-02-15", fin: "2027-02-28" });
  repetir(una, 2);
  assert.deepEqual([una.fecha, una.fin], ["2027-03-15", "2027-03-31"]);
});

test("los estados dependen de la fecha y de la antelación", () => {
  const estado = (datos) => estadoDe(crear(datos), HOY);
  assert.equal(estado({ fecha: "2027-02-06" }), "adelante");
  assert.equal(estado({ fecha: "2027-02-05" }), "cerca");
  assert.equal(estado({ fecha: "2027-03-01", antelacion: "60" }), "cerca");
  assert.equal(estado({ fecha: "2027-01-07", antelacion: "0" }), "adelante");
  assert.equal(estado({ fecha: HOY }), "hoy");
  assert.equal(estado({ fecha: "2027-01-05" }), "pasada");
  assert.equal(estado({ fecha: "2027-01-01", fin: HOY }), "abierto");
  assert.equal(estado({ fecha: "2026-12-01", fin: "2027-01-05" }), "pasada");
  assert.equal(estado({ fecha: "2027-01-05", hecha: true }), "hecha");
});

test("con varias repeticiones atrasadas propone la siguiente y sabe cuál es la primera sin pasar", () => {
  const una = crear({ fecha: "2026-08-31", repeticion: "1" });
  assert.equal(siguienteDe(una).fecha, "2026-09-30", "desde la prevista, no desde hoy");
  assert.deepEqual(proximaSinPasar(una, HOY), { fecha: "2027-01-31", fin: null, saltadas: 4 });
});

test("deshacer devuelve la fecha, el día recordado y el estado", () => {
  const una = crear({ fecha: "2027-02-28", repeticion: "1", dia: 28 });
  Object.assign(una, { dia: 31 });
  const antes = structuredClone(una);
  marcarHecha(una, HOY, { fecha: "2027-04-10", fin: null });
  assert.deepEqual([una.fecha, una.dia, una.historial.at(-1).hecha], ["2027-04-10", 10, HOY]);
  deshacerHecha(una);
  assert.deepEqual(una, antes);
  assert.throws(() => deshacerHecha(una));

  const unica = crear({ fecha: HOY });
  marcarHecha(unica, HOY, null);
  assert.deepEqual([unica.hecha, recordatoriosDeInicio([unica], HOY, 5).hoy.length], [true, 0]);
  deshacerHecha(unica);
  assert.equal(unica.hecha, false);
});

test("lo que ya toca va por fecha, con lo pasado delante, y el resto espera", () => {
  const lista = [
    crear({ id: "lejos", fecha: "2027-05-01" }),
    crear({ id: "luego", fecha: "2027-01-08", pospuesto: "2027-01-07" }),
    crear({ id: "hecho", fecha: "2027-01-08", hecha: true }),
    crear({ id: "sin-fecha", fecha: null }),
    ...["2027-06-01", "2027-07-01"].map((fecha) => crear({ id: fecha, fecha })),
    crear({ id: "plazo", fecha: "2026-12-01", fin: "2027-01-20" }),
    crear({ id: "cerca", fecha: "2027-01-10" }),
    crear({ id: "pasada", fecha: "2027-01-02" }),
  ];
  const { hoy, proximos, faltan } = recordatoriosDeInicio(lista, HOY, 2);
  assert.deepEqual(hoy.map(({ id }) => id), ["pasada", "cerca", "plazo"]);
  assert.deepEqual([proximos.map(({ id }) => id), faltan], [["lejos", "2027-06-01"], 2], "el pospuesto cuenta entre los que faltan");
  // Con siete días de antelación, sale justo siete días antes y ya no se va solo.
  const siete = crear({ fecha: "2027-01-13", antelacion: "7" });
  const toca = (dia) => recordatoriosDeInicio([siete], dia, 5).hoy.length;
  assert.deepEqual(["2027-01-05", "2027-01-06", "2027-01-13", "2027-02-01"].map(toca), [0, 1, 1, 1]);
});

test("el calendario enseña cada repetición, y el inicio y el fin de un plazo", () => {
  const fechas = (una, desde, hasta) => ocurrencias(una, desde, hasta).map(({ fecha, tipo }) => `${fecha} ${tipo}`);
  assert.deepEqual(fechas(crear({ fecha: "2027-01-31", repeticion: "1" }), "2027-02-01", "2027-03-31"), ["2027-02-28 vence", "2027-03-31 vence"]);
  assert.deepEqual(fechas(crear({ fecha: "2027-01-20", fin: "2027-02-05" }), "2027-02-01", "2027-02-28"), ["2027-02-05 cierra"]);
  assert.deepEqual(fechas(crear({ fecha: "2027-01-20" }), "2027-02-01", "2027-02-28"), []);
});

test("el total mensual solo suma facturas y suscripciones que se repiten", () => {
  const una = (categoria, repeticion, importe, anios = 0) => crear({ fecha: HOY, categoria, repeticion, importe, anios });
  const lista = [
    una("facturas", "1", 4800), una("suscripciones", "12", 12000), una("facturas", "3", 100),
    una("seguros", "12", 50000), una("facturas", "no", 9999), una("suscripciones", "anios", 24000, 2),
  ];
  assert.equal(totalMensual(lista), 4800 + 1000 + 33 + 1000);
});

test("guardar, marcar y restaurar desde el almacén", async () => {
  const almacen = crearAlmacen(crearPersistenciaMemoria(crearDatosVacios()), () => new Date(2027, 0, 6, 10));
  const datos = { nombre: "Recibo", categoria: "facturas", fecha: "2027-01-31", fin: "", repeticion: "1", antelacion: "15", importe: 1250, nota: "" };
  const id = await almacen.guardar("renovaciones", datos);
  const leer = async () => (await almacen.listar("renovaciones"))[0];
  await almacen.renovar(id, { fecha: "2027-02-28", fin: null });
  assert.deepEqual([(await leer()).dia, (await leer()).historial.length], [31, 1]);
  // Cambiar el nombre no pierde ni el historial ni el día.
  await almacen.guardar("renovaciones", { ...(await leer()), nombre: "Recibo de la luz" });
  assert.deepEqual([(await leer()).dia, (await leer()).historial.length], [31, 1]);

  const copia = await almacen.exportar();
  await almacen.deshacerRenovacion(id);
  assert.equal((await leer()).fecha, "2027-01-31");
  await almacen.restaurar(copia);
  assert.deepEqual([(await leer()).fecha, (await leer()).historial[0].fecha], ["2027-02-28", "2027-01-31"]);

  const malas = [{ fin: "2027-01-01" }, { repeticion: "anios" }, { fecha: "ayer" }, { fecha: "", fin: "2027-02-01" }, { importe: -1 }, { antelacion: "8" }, { categoria: "x" }];
  for (const mala of malas) await assert.rejects(almacen.guardar("renovaciones", { ...datos, ...mala }), undefined, JSON.stringify(mala));
  await assert.rejects(almacen.renovar(id, { fecha: "ayer", fin: null }));
});
