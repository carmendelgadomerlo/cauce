// Cuándo se sincroniza la cuenta y qué pasa al salir. Sin pantallas.
import assert from "node:assert/strict";
import { test } from "node:test";
import { crearPersistenciaLocal } from "../js/datos/local.js";
import { caducar, CLAVE, CORREO, crearVisita } from "./ayudas/dispositivo.js";
import { crearServidor } from "./ayudas/servidor.js";

const tarea = (titulo, mas = {}) => ({ titulo, minutos: 30, fecha: "2027-01-05", ...mas });

async function entrar(servidor, otros = {}) {
  const visita = crearVisita({ servidor, ...otros });
  await visita.cuenta.entrar(CORREO, CLAVE);
  const { caso } = await visita.cuenta.mirarPrimeraVez();
  await visita.cuenta.empezarCon(caso === "nueva" ? "nada" : "cuenta");
  return visita;
}
function crearCuentaVacia() {
  const servidor = crearServidor();
  servidor.alta(CORREO, CLAVE);
  return servidor;
}

test("la cuenta no toca los datos de «sin cuenta», ni al revés", async () => {
  const movil = await entrar(crearCuentaVacia());
  await movil.almacen().guardar("tareas", tarea("de la cuenta"));
  assert.equal(crearPersistenciaLocal(movil.guardado).existe(), false);
});

test("sin conexión se guarda aquí, se sabe cuánto falta y se sube al volver", async () => {
  const servidor = crearCuentaVacia();
  const movil = await entrar(servidor);
  servidor.conectado = false;
  await movil.almacen().guardar("tareas", tarea("sin conexión"));
  await assert.rejects(movil.cuenta.sincronizar());
  assert.equal(movil.cuenta.estado(), "conexion");
  assert.equal(movil.cuenta.pendientes(), 1);
  servidor.conectado = true;
  await movil.cuenta.sincronizar();
  assert.equal(movil.cuenta.estado(), "al-dia");
  assert.equal(movil.cuenta.pendientes(), 0);
  assert.equal(servidor.datos.tareas.length, 1);
});

test("con la sesión caducada se sigue usando y, al entrar otra vez, se sube sin perder nada", async () => {
  const servidor = crearCuentaVacia();
  const { guardado } = await entrar(servidor);
  caducar(servidor, guardado);
  const movil = crearVisita({ servidor, guardado });
  await movil.almacen().guardar("tareas", tarea("con la sesión caducada"));
  await assert.rejects(movil.cuenta.sincronizar());
  assert.equal(movil.cuenta.estado(), "caducada");
  await movil.cuenta.entrar(CORREO, CLAVE);
  await movil.cuenta.sincronizar();
  assert.equal(servidor.datos.tareas[0].titulo, "con la sesión caducada");
});

test("al abrir se baja antes lo de la nube, y un servidor que no contesta no bloquea la app", async () => {
  const servidor = crearCuentaVacia();
  const movil = await entrar(servidor);
  const { guardado } = await entrar(servidor);
  await movil.almacen().guardar("tareas", tarea("del móvil"));
  await movil.cuenta.sincronizar();
  const ordenador = crearVisita({ servidor, guardado });
  await ordenador.cuenta.prepararDia();
  assert.equal(ordenador.datos().tareas.length, 1);
  assert.equal(ordenador.llegadas, 1);

  const { fetch } = servidor;
  servidor.fetch = () => new Promise(() => {});
  const otraVez = crearVisita({ servidor, guardado });
  const vivo = setInterval(() => {}, 100); // Node no espera a los relojes de las pruebas.
  const antes = Date.now();
  await otraVez.cuenta.prepararDia();
  clearInterval(vivo);
  const tardado = Date.now() - antes;
  assert.ok(tardado > 2500 && tardado < 4000, `${tardado} ms`);
  servidor.fetch = fetch;
});

test("dos pestañas abiertas no se pisan", async () => {
  const servidor = crearCuentaVacia();
  const una = await entrar(servidor);
  const otra = crearVisita({ servidor, guardado: una.guardado });
  for (let vez = 0; vez < 4; vez += 1) {
    await una.almacen().guardar("tareas", tarea(`una ${vez}`));
    const juntas = [una.cuenta.sincronizar(), otra.cuenta.sincronizar()];
    await otra.almacen().guardar("tareas", tarea(`otra ${vez}`));
    await Promise.all(juntas);
  }
  await una.cuenta.sincronizar();
  assert.equal(una.datos().tareas.length, 8);
  assert.deepEqual(servidor.datos.tareas.map(({ id }) => id).sort(), una.datos().tareas.map(({ id }) => id).sort());
});

test("al salir se borra de aquí todo lo de la cuenta, y solo eso", async () => {
  const servidor = crearCuentaVacia();
  const guardado = (await entrar(servidor)).guardado;
  guardado.setItem("cauce:datos", "{}");
  const visita = crearVisita({ servidor, guardado });
  const { id } = visita.cuenta.actual();
  guardado.setItem(`cauce:datos:u:${id}:v4`, "{}");
  await visita.cuenta.fotos().guardar("x", new Blob([]));
  await visita.almacen().guardar("tareas", tarea("pendiente"));
  servidor.conectado = false;
  assert.equal(await visita.cuenta.antesDeSalir(), 1);
  servidor.conectado = true;
  assert.equal(await visita.cuenta.antesDeSalir(), 0);
  await visita.cuenta.salir();
  assert.deepEqual(guardado.claves(), ["cauce:datos"]);
  assert.deepEqual(await visita.fotosDe(`cauce-u-${id}`).listar(), []);
});

test("si se sale a mitad de una sincronización, no vuelve a aparecer nada", async () => {
  const servidor = crearCuentaVacia();
  const movil = await entrar(servidor);
  const ordenador = await entrar(servidor);
  await ordenador.almacen().guardar("tareas", tarea("del ordenador"));
  await ordenador.cuenta.sincronizar();
  const enMarcha = movil.cuenta.sincronizar().catch(() => {});
  await movil.cuenta.salir();
  await enMarcha;
  assert.deepEqual(movil.guardado.claves(), []);
});

test("el cambio de día en dos dispositivos a la vez, entero, no duplica", async () => {
  const servidor = crearCuentaVacia();
  const movil = await entrar(servidor, { dia: "2027-01-04" });
  await movil.almacen().guardar("tareas", tarea("larga", { minutos: 480, fecha: "2027-01-04" }));
  await movil.cuenta.sincronizar();
  const ordenador = await entrar(servidor, { dia: "2027-01-04" });
  for (const uno of [movil, ordenador]) uno.dia = "2027-01-05";
  await Promise.all([movil, ordenador].map(async (uno) => {
    await uno.cuenta.prepararDia();
    await uno.almacen().cargarDia();
  }));
  for (const uno of [movil, ordenador, movil]) await uno.cuenta.sincronizar();
  assert.equal(movil.datos().tareas.reduce((suma, { minutos }) => suma + minutos, 0), 480);
  assert.deepEqual(movil.datos().tareas, ordenador.datos().tareas);
});
