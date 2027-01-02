// «Mi dinero» entre dos dispositivos, y con una nube a la que le falta su migración.
import assert from "node:assert/strict";
import { test } from "node:test";
import { crearDatosVacios } from "../js/datos/almacen.js";
import { crearDatosDemo } from "../js/datos/demo.js";
import { aFilas, contarDiferencias, diferencias } from "../js/datos/filas.js";
import { crearPersistenciaLocal } from "../js/datos/local.js";
import { CLAVE, CORREO, crearDispositivo, crearPareja, crearVisita } from "./ayudas/dispositivo.js";
import { crearServidor } from "./ayudas/servidor.js";

const HOY = "2027-01-05";
const ANTES = "2026-12-01";
const cuenta = (id, cambios = {}) => ({ id, nombre: id, tipo: "cuentas", aportado: null, nota: "", cerrada: null, ...cambios });
const saldo = (valor, movimiento = 0) => ({ saldo: valor, movimiento });
const preparar = (datos) => {
  datos.cuentas.push(cuenta("a"), cuenta("b", { tipo: "inversion", aportado: 100 }));
  datos.saldos[ANTES] = { a: saldo(1000), b: saldo(500) };
};
const mismos = (unos, otros) => assert.equal(contarDiferencias(diferencias(aFilas(unos), aFilas(otros))), 0);
const poner = (dispositivo, saldos, dia = HOY) => dispositivo.almacen.ponerAlDia(dia, saldos.map(([id, valor, movimiento = 0]) => ({ id, saldo: valor, movimiento })));
const ORDENES = [["movil", "ordenador"], ["ordenador", "movil"]];

test("los dos ponen al día a la vez cuentas distintas: valen los dos cambios, sin duplicar", async () => {
  for (const orden of ORDENES) {
    const pareja = await crearPareja(preparar);
    const { movil, ordenador, acordar, servidor } = pareja;
    // Cada uno guarda todas, pero solo ha cambiado una.
    await poner(movil, [["a", 1200], ["b", 500]]);
    await poner(ordenador, [["a", 1000], ["b", 650, 100]]);
    await acordar(...orden.map((nombre) => pareja[nombre]));
    assert.deepEqual(movil.datos().saldos[HOY], { a: saldo(1200), b: saldo(650, 100) });
    mismos(movil.datos(), ordenador.datos());
    assert.equal(servidor.datos.saldos.length, 4);
  }
});

test("si los dos cambian el mismo saldo, gana el último que se sincroniza", async () => {
  const { movil, ordenador, acordar } = await crearPareja(preparar);
  await poner(movil, [["a", 1200]]);
  await poner(ordenador, [["a", 1300]]);
  await acordar(ordenador, movil);
  assert.equal(ordenador.datos().saldos[HOY].a.saldo, 1200);
  mismos(movil.datos(), ordenador.datos());
});

test("borrar una cuenta la quita de los dos; si en el otro se ha puesto al día, vuelve con su historia", async () => {
  for (const orden of ORDENES) {
    const pareja = await crearPareja(preparar);
    const { movil, ordenador, acordar, servidor } = pareja;
    await movil.almacen.borrar("cuentas", "a");
    await acordar();
    assert.deepEqual(ordenador.datos().saldos, { [ANTES]: { b: saldo(500) } });
    assert.equal(servidor.datos.saldos.length, 1);

    await movil.almacen.borrar("cuentas", "b");
    await poner(ordenador, [["b", 700]]);
    await acordar(...orden.map((nombre) => pareja[nombre]));
    assert.deepEqual(movil.datos().saldos, { [ANTES]: { b: saldo(500) }, [HOY]: { b: saldo(700) } });
    assert.deepEqual(movil.datos().cuentas.map(({ id }) => id), ["b"]);
    mismos(movil.datos(), ordenador.datos());
  }
});

test("borrar un día en uno y cerrar una cuenta en el otro se juntan", async () => {
  const { movil, ordenador, acordar } = await crearPareja(preparar);
  await movil.almacen.borrarSaldos(ANTES);
  await ordenador.almacen.cerrarCuenta("a", true);
  await ordenador.almacen.ponerDineroEnInicio(true);
  await acordar();
  const { cuentas, saldos, dinero } = movil.datos();
  assert.deepEqual([saldos, cuentas[0].cerrada, dinero], [{}, HOY, { tarjeta: true }]);
  mismos(movil.datos(), ordenador.datos());
});

// --- Sin las tablas nuevas

const sinMigracion = () => {
  const servidor = crearServidor();
  servidor.alta(CORREO, CLAVE);
  servidor.sinTablas = ["cuentas", "saldos"];
  return servidor;
};

test("sin las tablas nuevas, lo demás se sincroniza y no se borra nada; al crearlas, se sube", async () => {
  const servidor = sinMigracion();
  const datos = crearDatosVacios();
  preparar(datos);
  const movil = await crearDispositivo(servidor, { datos });
  const ordenador = await crearDispositivo(servidor);
  assert.deepEqual(await movil.sincronizar(), { haCambiado: false, faltan: true });
  await ordenador.sincronizar();
  await ordenador.almacen.guardar("compra", { nombre: "Pan", estado: "falta" });
  assert.equal((await ordenador.sincronizar()).faltan, false, "aquí no hay nada que esté esperando");
  assert.deepEqual(await movil.sincronizar(), { haCambiado: true, faltan: true });
  assert.deepEqual(movil.datos().compra.map(({ nombre }) => nombre), ["Pan"]);
  assert.deepEqual(movil.datos().saldos, datos.saldos);
  assert.equal(movil.pendientes(), 4);

  servidor.sinTablas = [];
  assert.equal((await movil.sincronizar()).faltan, false);
  await ordenador.sincronizar();
  assert.equal(movil.pendientes(), 0);
  mismos(movil.datos(), ordenador.datos());
  assert.equal(ordenador.datos().cuentas.length, 2);
});

test("si las tablas dejan de estar, lo de aquí no se toma por borrado", async () => {
  const { servidor, movil } = await crearPareja(preparar);
  servidor.sinTablas = ["cuentas", "saldos"];
  await movil.almacen.guardar("compra", { nombre: "Pan", estado: "falta" });
  await movil.sincronizar();
  assert.equal(movil.datos().cuentas.length, 2);
  servidor.sinTablas = [];
  await movil.sincronizar();
  assert.equal(servidor.datos.cuentas.length, 2);
});

test("al entrar por primera vez sin las tablas, se avisa y lo de «sin cuenta» no se quita hasta que se sube", async () => {
  const servidor = sinMigracion();
  const visita = crearVisita({ servidor });
  const demo = crearDatosDemo();
  crearPersistenciaLocal(visita.guardado).escribir(demo);
  await visita.cuenta.entrar(CORREO, CLAVE);
  assert.equal((await visita.cuenta.mirarPrimeraVez()).caso, "subir");
  await visita.cuenta.empezarCon("aqui");
  assert.equal(visita.cuenta.estado(), "incompleta");
  assert.equal(servidor.datos.tareas.length, demo.tareas.length);
  assert.ok(visita.cuenta.pendientes() > 0, "antes de salir, avisa");
  assert.ok(visita.guardado.getItem("cauce:datos"));
  mismos(visita.datos(), demo);

  servidor.sinTablas = [];
  await visita.cuenta.sincronizar();
  assert.equal(visita.cuenta.estado(), "al-dia");
  assert.equal(visita.guardado.getItem("cauce:datos"), null);
  assert.equal(servidor.datos.cuentas.length, demo.cuentas.length);

  await visita.cuenta.borrar(CLAVE);
  assert.deepEqual([servidor.datos.cuentas.length, servidor.datos.saldos.length], [0, 0]);
});

test("otro fallo en las tablas nuevas no se confunde con que falten", async () => {
  const { servidor, movil } = await crearPareja(preparar);
  servidor.cortar = (peticion) => (peticion === "GET saldos" ? "antes" : null);
  await assert.rejects(movil.sincronizar(), { tipo: "conexion" });
});
