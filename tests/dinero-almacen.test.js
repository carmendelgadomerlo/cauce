import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearDatosDemo, crearPersistenciaMemoria } from "../js/datos/demo.js";

const HOY = "2027-06-15";
const crear = (datos = crearDatosVacios(), cuando = new Date(2027, 5, 15, 10)) => crearAlmacen(crearPersistenciaMemoria(datos), () => cuando);
const nueva = (cambios) => ({ nombre: "Ahorro", tipo: "cuentas", nota: "", puesto: null, saldo: 1000, ...cambios });
const leerTodo = async (almacen) => JSON.parse(await almacen.exportar());

test("crear una cuenta apunta su saldo de hoy; editarla no lo cambia", async () => {
  const almacen = crear();
  const id = await almacen.guardarCuenta(nueva({ puesto: 900 }));
  assert.deepEqual((await leerTodo(almacen)).saldos, { [HOY]: { [id]: { saldo: 1000, movimiento: 0 } } });
  await almacen.guardarCuenta({ id, nombre: "Otro nombre", tipo: "inversion", nota: "x" });
  const { cuentas: [una], total } = await almacen.cargarDinero();
  assert.deepEqual([una.nombre, una.tipo, una.puesto, total], ["Otro nombre", "inversion", 900, 1000]);
  await assert.rejects(almacen.guardarCuenta(nueva({ saldo: null })), { name: "ErrorDinero" });
  await assert.rejects(almacen.guardarCuenta(nueva({ nombre: " " })));
});

test("no guarda números de cuenta o de tarjeta, y explica por qué sin repetirlos", async () => {
  const almacen = crear();
  for (const campo of ["nombre", "nota"]) {
    const error = await almacen.guardarCuenta(nueva({ [campo]: "ES00 0000 0000 0000 0000 0000" })).catch((uno) => uno);
    assert.match(error.message, /número de cuenta o de tarjeta/);
    assert.doesNotMatch(error.message, /\d/);
  }
  assert.equal((await almacen.cargarDinero()).cuentas.length, 0);
});

test("poner al día el mismo día sustituye, mueve lo aportado y se puede deshacer", async () => {
  const almacen = crear();
  const id = await almacen.guardarCuenta(nueva({ tipo: "inversion", puesto: 900 }));
  const antes = await leerTodo(almacen);
  const deshacer = await almacen.ponerAlDia(HOY, [{ id, saldo: 1500, movimiento: 400 }]);
  assert.equal((await almacen.cargarDinero()).cuentas[0].puesto, 1300);
  await almacen.ponerAlDia(HOY, [{ id, saldo: 1600, movimiento: 300 }]);
  const { cuentas: [una], total } = await almacen.cargarDinero();
  assert.deepEqual([total, una.puesto], [1600, 1200], "no se suma dos veces");
  await deshacer();
  const { cuentas, saldos } = await leerTodo(almacen);
  assert.deepEqual([cuentas, saldos], [antes.cuentas, antes.saldos]);
});

test("corregir lo aportado deja el total que se escribe, y borrar un día lo descuenta", async () => {
  const almacen = crear();
  const id = await almacen.guardarCuenta(nueva({ tipo: "inversion", puesto: 900 }));
  await almacen.ponerAlDia("2027-05-01", [{ id, saldo: 800, movimiento: 100 }]);
  await almacen.guardarCuenta({ ...nueva({ tipo: "inversion" }), id, puesto: 50 });
  assert.equal((await almacen.cargarDinero()).cuentas[0].puesto, 50);
  const deshacer = await almacen.borrarSaldos("2027-05-01");
  assert.equal((await almacen.cargarDinero()).cuentas[0].puesto, -50);
  await deshacer();
  assert.equal((await almacen.cargarDinero()).cuentas[0].puesto, 50);
});

test("se pueden añadir meses anteriores, pero no días que no han llegado", async () => {
  const almacen = crear();
  const id = await almacen.guardarCuenta(nueva());
  await almacen.ponerAlDia("2027-02-01", [{ id, saldo: 700, movimiento: 0 }]);
  const { serie, total, cambio } = await almacen.cargarDinero();
  assert.deepEqual([serie.map(({ total }) => total), total, cambio], [[700, 1000], 1000, 300]);
  for (const mal of ["2027-06-16", "ayer", "", null]) await assert.rejects(almacen.ponerAlDia(mal, [{ id, saldo: 1, movimiento: 0 }]), { name: "ErrorDinero" });
  await assert.rejects(almacen.ponerAlDia(HOY, []), { name: "ErrorDinero" });
  await assert.rejects(almacen.ponerAlDia(HOY, [{ id, saldo: -1, movimiento: 0 }]), { name: "ErrorDinero" });
});

test("cerrar una cuenta deja de contarla sin perder su historia", async () => {
  const almacen = crear();
  const id = await almacen.guardarCuenta(nueva());
  await almacen.ponerAlDia("2027-02-01", [{ id, saldo: 700, movimiento: 0 }]);
  const deshacer = await almacen.cerrarCuenta(id, true);
  const cerrada = await almacen.cargarDinero();
  assert.deepEqual([cerrada.total, cerrada.cuentas[0].abierta, cerrada.serie.map(({ total }) => total)], [0, false, [700, 0]]);
  await assert.rejects(almacen.ponerAlDia(HOY, [{ id, saldo: 5, movimiento: 0 }]), { name: "ErrorDinero" });
  await deshacer();
  assert.equal((await almacen.cargarDinero()).total, 1000);
});

test("borrar una cuenta borra también sus saldos, y no los de las demás", async () => {
  const almacen = crear(crearDatosDemo(new Date(2027, 5, 15)));
  const antes = await leerTodo(almacen);
  await almacen.borrar("cuentas", "monedas");
  const { cuentas, saldos } = await leerTodo(almacen);
  assert.equal(cuentas.length, antes.cuentas.length - 1);
  assert.ok(Object.values(saldos).every((uno) => !("monedas" in uno) && "diario" in uno));
});

test("el recordatorio es mensual, se quita y no se repite", async () => {
  const almacen = crear();
  assert.equal((await almacen.cargarDinero()).recordatorio, null);
  await almacen.recordarDinero(31);
  await almacen.recordarDinero(31);
  const { renovaciones, preferencias } = await leerTodo(almacen);
  assert.deepEqual(renovaciones.map(({ nombre, fecha, dia, repeticion }) => [nombre, fecha, dia, repeticion]), [["Poner al día mi dinero", "2027-06-30", 31, "1"]]);
  assert.ok(preferencias.modulos.includes("renovaciones"));
  await almacen.recordarDinero(1);
  assert.deepEqual((await almacen.cargarDinero()).recordatorio, { dia: 1, fecha: "2027-07-01" });
  await almacen.recordarDinero(null);
  assert.equal((await leerTodo(almacen)).renovaciones.length, 0);
  await assert.rejects(almacen.recordarDinero(32), { name: "ErrorDinero" });
});

test("en Inicio solo sale si se pide, y no toca las estadísticas ni «Tus días»", async () => {
  const almacen = crear(crearDatosDemo(new Date(2027, 5, 15)));
  const dia = await almacen.cargarDia();
  assert.ok(!dia.tarjetas.includes("dinero") && dia.dinero === null);
  const sinDinero = crear({ ...crearDatosDemo(new Date(2027, 5, 15)), cuentas: [], saldos: {} });
  assert.deepEqual(await almacen.cargarEstadisticas(), await sinDinero.cargarEstadisticas());
  assert.deepEqual(await almacen.cargarDias(), await sinDinero.cargarDias());
  await almacen.ponerDineroEnInicio(true);
  const con = await almacen.cargarDia();
  assert.ok(con.tarjetas.includes("dinero") && con.dinero.total > 0);
  await almacen.activarModulo("dinero", false);
  assert.ok(!(await almacen.cargarDia()).tarjetas.includes("dinero"));
});

test("una copia trae las cuentas y los saldos; los que se quedan sin cuenta, no", async () => {
  const datos = crearDatosDemo(new Date(2027, 5, 15));
  datos.saldos["2027-01-02"] = { inventada: { saldo: 5, movimiento: 0 } };
  const almacen = crear();
  await almacen.restaurar(JSON.stringify(datos));
  const { cuentas, saldos } = await leerTodo(almacen);
  assert.deepEqual(cuentas, datos.cuentas);
  delete datos.saldos["2027-01-02"];
  assert.deepEqual(saldos, datos.saldos);
});
