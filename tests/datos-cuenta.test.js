// Copias y borrado de la cuenta, con sesión.
import assert from "node:assert/strict";
import { test } from "node:test";
import { crearDatosVacios } from "../js/datos/almacen.js";
import { crearDatosDemo } from "../js/datos/demo.js";
import { aFilas, contarDiferencias, diferencias } from "../js/datos/filas.js";
import { crearPersistenciaLocal } from "../js/datos/local.js";
import { crearSeccionBorrar } from "../js/pantallas/cuenta.js";
import { abrir, arrancar, ventana } from "./ayudas/app.js";
import { CLAVE, CORREO, crearVisita } from "./ayudas/dispositivo.js";
import { crearServidor } from "./ayudas/servidor.js";

const mismos = (unos, otros) => assert.equal(contarDiferencias(diferencias(aFilas(unos), aFilas(otros))), 0);

async function conDemo(servidor) {
  const visita = crearVisita({ servidor });
  if (servidor.datos.tareas.length) {
    await visita.cuenta.entrar(CORREO, CLAVE);
    await visita.cuenta.empezarCon("cuenta");
    return visita;
  }
  crearPersistenciaLocal(visita.guardado).escribir(crearDatosDemo());
  await visita.cuenta.entrar(CORREO, CLAVE);
  await visita.cuenta.empezarCon("aqui");
  return visita;
}
function crearCuentaNueva() {
  const servidor = crearServidor();
  servidor.alta(CORREO, CLAVE);
  return servidor;
}

test("restaurar una copia sustituye también la nube y los otros dispositivos", async () => {
  const servidor = crearCuentaNueva();
  const movil = await conDemo(servidor);
  const ordenador = await conDemo(servidor);
  const copia = crearDatosVacios();
  copia.tareas.push({ id: "una", titulo: "de la copia", minutos: 30, fecha: "2027-01-05", objetivoId: null, modo: "", exigente: false, hecha: false });
  // Lo último del otro dispositivo, que este aún no ha bajado, también se sustituye.
  await ordenador.almacen().guardar("tareas", { titulo: "recién creada", minutos: 15, fecha: "2027-01-05" });
  await ordenador.cuenta.sincronizar();

  await movil.cuenta.antesDeRestaurar();
  assert.ok(movil.cuenta.copiaAnterior().datos.tareas.some(({ titulo }) => titulo === "recién creada"));
  await movil.almacen().restaurar(JSON.stringify(copia));
  await movil.cuenta.sincronizar();
  await ordenador.cuenta.sincronizar();
  mismos(movil.datos(), copia);
  mismos(ordenador.datos(), copia);
  assert.deepEqual(servidor.datos.tareas.map(({ id }) => id), ["una"]);
});

test("la copia descargada con sesión es la misma que sin cuenta", async () => {
  const movil = await conDemo(crearCuentaNueva());
  mismos(JSON.parse(await movil.almacen().exportar({ conFotos: false })), crearDatosDemo());
});

test("borrar la cuenta pide la contraseña, no deja nada suyo y no toca a otra persona", async () => {
  const servidor = crearCuentaNueva();
  servidor.alta("berto@ejemplo.test", "otra-de-prueba");
  const berto = crearVisita({ servidor });
  await berto.cuenta.entrar("berto@ejemplo.test", "otra-de-prueba");
  await berto.cuenta.empezarCon("nada");
  const ana = await conDemo(servidor);
  await assert.rejects(ana.cuenta.borrar("no-es-esta"), { name: "ErrorSesion" });
  assert.ok(servidor.datos.tareas.length);
  servidor.conectado = false;
  await assert.rejects(ana.cuenta.borrar(CLAVE));
  servidor.conectado = true;
  assert.ok(ana.cuenta.lista(), "si falla, sigue todo");

  await ana.cuenta.borrar(CLAVE);
  assert.equal(servidor.datos.tareas.length, 0);
  assert.equal(servidor.datos.perfiles.length, 1);
  assert.deepEqual(ana.guardado.claves(), []);
  await berto.cuenta.sincronizar();
  assert.equal(berto.cuenta.estado(), "al-dia");
});

test("otro dispositivo con la cuenta ya borrada no la vuelve a crear ni pierde lo que tenía", async () => {
  const servidor = crearCuentaNueva();
  const movil = await conDemo(servidor);
  const ordenador = await conDemo(servidor);
  await movil.cuenta.borrar(CLAVE);
  await assert.rejects(ordenador.cuenta.sincronizar());
  assert.ok(ordenador.datos().tareas.length);
  assert.equal(servidor.datos.perfiles.length, 0);
});

test("la ventana de borrar exige marcar que se ha entendido", async () => {
  await arrancar();
  await abrir("entrada");
  let pedida = null;
  let salidas = 0;
  const cuenta = { actual: () => ({ correo: CORREO }), borrar: async (contrasena) => void (pedida = contrasena) };
  const seccion = crearSeccionBorrar(cuenta, () => (salidas += 1));
  seccion.querySelector("button").click();
  const [contrasena, casilla] = ventana().querySelectorAll("input");
  assert.equal(casilla.getAttribute("required"), "");
  assert.equal(contrasena.getAttribute("required"), "");
  contrasena.value = CLAVE;
  ventana().querySelector("form").dispatchEvent(new Event("submit", { cancelable: true }));
  await new Promise((listo) => setTimeout(listo, 20));
  assert.deepEqual([pedida, salidas], [CLAVE, 1]);
});
