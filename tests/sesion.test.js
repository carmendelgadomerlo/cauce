import assert from "node:assert/strict";
import { test } from "node:test";
import { crearCuenta } from "../js/datos/cuenta.js";
import { leerEnlace } from "../js/datos/enlaces.js";
import { crearSesion } from "../js/datos/sesion.js";
import { crearMemoria } from "./ayudas/dom.js";
import { crearServidor, URL_FALSA } from "./ayudas/servidor.js";

const CORREO = "ana@ejemplo.test";
const CLAVE = "una-de-prueba";

function preparar(servidor = crearServidor(), guardado = crearMemoria()) {
  const sesion = crearSesion({ url: URL_FALSA, clave: "publica", guardado, cargar: servidor.cargar });
  return { servidor, guardado, sesion, cuenta: crearCuenta({ guardado, sesion }) };
}

test("se entra con correo y contraseña, y la sesión se mantiene al volver a abrir", async () => {
  const { servidor, guardado, cuenta } = preparar();
  const ana = servidor.alta(CORREO, CLAVE);
  await cuenta.entrar(CORREO, CLAVE);
  assert.deepEqual(cuenta.actual(), { id: ana.id, correo: CORREO });
  const otraVisita = preparar(servidor, guardado);
  await otraVisita.cuenta.revisar();
  assert.equal(otraVisita.cuenta.estado(), "abierta");
});

test("los mensajes no dicen si un correo existe", async () => {
  const { servidor, cuenta } = preparar();
  servidor.alta(CORREO, CLAVE);
  const mensajes = [];
  for (const correo of [CORREO, "nadie@ejemplo.test"]) {
    await assert.rejects(cuenta.entrar(correo, "otra"), (error) => mensajes.push(error.message) > 0);
    await cuenta.pedirEnlace(correo, "https://app.test/cauce/");
  }
  assert.equal(mensajes[0], mensajes[1]);
  assert.equal(servidor.correos.length, 1);
  assert.equal(cuenta.actual(), null);
});

test("sin conexión lo dice, y se puede volver a intentar", async () => {
  const { servidor, cuenta } = preparar();
  servidor.alta(CORREO, CLAVE);
  servidor.conectado = false;
  await assert.rejects(cuenta.entrar(CORREO, CLAVE), { tipo: "conexion" });
  servidor.conectado = true;
  await cuenta.entrar(CORREO, CLAVE);
});

test("si la sesión caduca, la cuenta sigue en el dispositivo y se entra otra vez", async () => {
  const { servidor, guardado, cuenta } = preparar();
  servidor.alta(CORREO, CLAVE);
  servidor.alta("berto@ejemplo.test", CLAVE);
  await cuenta.entrar(CORREO, CLAVE);
  servidor.caducarSesiones();
  // Obliga a renovarla.
  const suya = JSON.parse(guardado.getItem("cauce:sesion"));
  guardado.setItem("cauce:sesion", JSON.stringify({ ...suya, expires_at: 1 }));
  const despues = preparar(servidor, guardado).cuenta;
  await despues.revisar();
  assert.equal(despues.estado(), "caducada");
  assert.equal(despues.actual().correo, CORREO);
  await assert.rejects(despues.entrar("berto@ejemplo.test", CLAVE), /otra cuenta/);
  assert.equal(despues.actual().correo, CORREO);
  await despues.entrar(CORREO, CLAVE);
  assert.equal(despues.estado(), "abierta");
});

test("se recupera la contraseña con el enlace del correo, una sola vez y en el mismo navegador", async () => {
  const { servidor, cuenta } = preparar();
  servidor.alta(CORREO, CLAVE);
  await cuenta.pedirEnlace(CORREO, "https://app.test/cauce/");
  const { codigo } = leerEnlace(new URL(servidor.correos[0].enlace));
  await assert.rejects(preparar(servidor).cuenta.usarEnlace(codigo), /mismo navegador/);
  assert.equal(await cuenta.usarEnlace(codigo), CORREO);
  await cuenta.ponerContrasena("otra-de-prueba");
  await assert.rejects(cuenta.usarEnlace(codigo), /ya no sirve/);
  await preparar(servidor).cuenta.entrar(CORREO, "otra-de-prueba");
});

test("para cambiar la contraseña hace falta la actual", async () => {
  const { servidor, cuenta } = preparar();
  servidor.alta(CORREO, CLAVE);
  await cuenta.entrar(CORREO, CLAVE);
  await assert.rejects(cuenta.cambiarContrasena("mala", "otra-de-prueba"), /actual no es correcta/);
  await assert.rejects(cuenta.cambiarContrasena(CLAVE, CLAVE), /distinta/);
  await cuenta.cambiarContrasena(CLAVE, "otra-de-prueba");
});

test("cerrar sesión no deja nada de ella, tampoco sin conexión", async () => {
  const { servidor, guardado, cuenta } = preparar();
  servidor.alta(CORREO, CLAVE);
  await cuenta.entrar(CORREO, CLAVE);
  await cuenta.pedirEnlace(CORREO, "https://app.test/cauce/"); // Deja también su propio código guardado.
  servidor.conectado = false;
  await cuenta.salir();
  assert.deepEqual(guardado.claves(), []);
});

test("el enlace del correo no se confunde con las rutas de la app", () => {
  const leer = (direccion) => leerEnlace(new URL(direccion, "https://app.test/cauce/"));
  assert.equal(leer("#/inicio"), null);
  assert.equal(leer("?estado=vacia#/inicio"), null);
  assert.deepEqual(leer("?code=abc"), { codigo: "abc", esAlta: false });
  assert.deepEqual(leer("?alta=1&code=abc"), { codigo: "abc", esAlta: true });
  assert.deepEqual(leer("?error=access_denied&error_code=otp_expired#error=access_denied"), { error: true });
  assert.deepEqual(leer("#error=access_denied&error_code=otp_expired"), { error: true });
  assert.deepEqual(leer("#access_token=x&type=recovery"), { error: true });
});
