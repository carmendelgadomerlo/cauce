// El primer inicio de sesión en un dispositivo: los cuatro casos, los cortes y la vuelta atrás.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { crearDatosVacios } from "../js/datos/almacen.js";
import { crearDatosDemo } from "../js/datos/demo.js";
import { aFilas, contarDiferencias, diferencias } from "../js/datos/filas.js";
import { crearPersistenciaLocal } from "../js/datos/local.js";
import { CLAVE, CORREO, crearVisita } from "./ayudas/dispositivo.js";
import { crearServidor } from "./ayudas/servidor.js";

const IMAGEN = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])], { type: "image/jpeg" });
const mismos = (unos, otros) => assert.equal(contarDiferencias(diferencias(aFilas(unos), aFilas(otros))), 0);

function crearCuentaNueva() {
  const servidor = crearServidor();
  servidor.alta(CORREO, CLAVE);
  return servidor;
}
/** Un navegador con esos datos «sin cuenta», que acaba de iniciar sesión. */
async function llegar(servidor, datos = null, visita = crearVisita({ servidor })) {
  if (datos) crearPersistenciaLocal(visita.guardado).escribir(structuredClone(datos));
  await visita.cuenta.entrar(CORREO, CLAVE);
  return { ...visita, mirada: await visita.cuenta.mirarPrimeraVez(), sinCuenta: crearPersistenciaLocal(visita.guardado) };
}
async function subir(servidor, datos) {
  const visita = await llegar(servidor, datos);
  await visita.cuenta.empezarCon("aqui");
  return visita;
}

test("nada aquí y nada en la cuenta: empieza de cero", async () => {
  const servidor = crearCuentaNueva();
  // Haber abierto la app sin apuntar nada no cuenta como tener datos.
  const abierta = { ...crearDatosVacios(), frase: { dia: "2027-01-05", id: "x", vistas: ["x"] }, resultados: { desde: "2027-01-05", dias: {} } };
  for (const datos of [null, crearDatosVacios(), abierta]) assert.equal((await llegar(servidor, datos)).mirada.caso, "nueva");
  const { cuenta, datos } = await llegar(servidor);
  await cuenta.empezarCon("nada");
  mismos(datos(), crearDatosVacios());
  assert.equal(servidor.datos.perfiles.length, 1);
});

test("nada aquí y datos en la cuenta: los baja", async () => {
  const servidor = crearCuentaNueva();
  const demo = crearDatosDemo();
  await subir(servidor, demo);
  const otro = await llegar(servidor);
  assert.equal(otro.mirada.caso, "bajar");
  await otro.cuenta.empezarCon("cuenta");
  mismos(otro.datos(), demo);
});

test("datos aquí y nada en la cuenta: pregunta, sube, comprueba y deja de ser de «sin cuenta»", async () => {
  const servidor = crearCuentaNueva();
  const demo = crearDatosDemo();
  demo.libros[0].foto = "portada";
  const visita = crearVisita({ servidor });
  await visita.fotosDe().guardar("portada", IMAGEN);
  const { cuenta, mirada, sinCuenta, guardado, datos } = await llegar(servidor, demo, visita);
  assert.equal(mirada.caso, "subir");
  assert.deepEqual([mirada.aqui.tareas, mirada.aqui.objetivos, mirada.aqui.imagenes, mirada.enCuenta], [demo.tareas.length, demo.objetivos.length, 1, null]);
  const pasos = [];
  await cuenta.empezarCon("aqui", (hechos, total) => pasos.push([hechos, total]));
  assert.deepEqual(pasos.at(-1)[0], pasos.at(-1)[1]);
  mismos(datos(), demo);
  assert.equal(sinCuenta.existe(), false);
  assert.deepEqual(JSON.parse(guardado.getItem(`cauce:copia:${cuenta.actual().id}`)).datos, demo);
  // La imagen sigue en el dispositivo, ya con la cuenta, y no ha salido de él.
  assert.ok(await cuenta.fotos().leer("portada"));
  assert.ok(!JSON.stringify(servidor.datos).includes("/9j/"));
});

test("se puede decir que no: la cuenta empieza de cero y lo de aquí vuelve al salir", async () => {
  const servidor = crearCuentaNueva();
  const demo = crearDatosDemo();
  const { cuenta, datos, sinCuenta } = await llegar(servidor, demo);
  await cuenta.empezarCon("nada");
  assert.equal(datos().tareas.length, 0);
  assert.equal(servidor.datos.tareas.length, 0);
  await cuenta.salir();
  assert.deepEqual(sinCuenta.leer(), demo);
});

test("datos en los dos sitios: se elige y no se mezclan", async () => {
  const demo = crearDatosDemo();
  const otros = crearDatosVacios();
  otros.preferencias.nombre = "Otra";
  otros.tareas.push({ id: demo.tareas[0].id, titulo: "de aquí", minutos: 5, fecha: "2027-01-05", objetivoId: null, modo: "", exigente: false, hecha: false });

  const conCuenta = crearCuentaNueva();
  await subir(conCuenta, demo);
  const uno = await llegar(conCuenta, otros);
  assert.equal(uno.mirada.caso, "elegir");
  assert.deepEqual([uno.mirada.aqui.tareas, uno.mirada.enCuenta.tareas], [1, demo.tareas.length]);
  await uno.cuenta.empezarCon("cuenta");
  mismos(uno.datos(), demo);
  assert.deepEqual(uno.sinCuenta.leer(), otros);

  const conAqui = crearCuentaNueva();
  const movil = await subir(conAqui, demo);
  const dos = await llegar(conAqui, otros);
  mismos(JSON.parse(await dos.cuenta.copiaDe("cuenta")), demo);
  await dos.cuenta.empezarCon("aqui");
  mismos(dos.datos(), otros);
  assert.equal(conAqui.datos.tareas.length, 1);
  mismos(JSON.parse(dos.guardado.getItem(`cauce:copia:${dos.cuenta.actual().id}`)).datos, demo);
  // Al otro dispositivo le llega la sustitución.
  await movil.cuenta.sincronizar();
  mismos(movil.datos(), otros);
});

test("si la subida se corta, no se borra nada de aquí y se repite sin duplicar", async () => {
  const demo = crearDatosDemo();
  for (const cuando of ["antes", "despues"]) {
    for (const corte of [1, 4, 9, 14, 15, 40]) {
      const servidor = crearCuentaNueva();
      const { cuenta, sinCuenta, datos, guardado } = await llegar(servidor, demo);
      let veces = 0;
      servidor.cortar = (peticion) => (peticion.includes("token") || (veces += 1) !== corte + 30 ? null : cuando);
      await cuenta.empezarCon("aqui").catch(() => {});
      if (veces < corte + 30) continue; // Ya había terminado.
      assert.deepEqual(sinCuenta.leer(), demo, "lo de aquí sigue");
      servidor.cortar = () => null;
      // Como si se cerrara la app y se abriera otra vez.
      const despues = crearVisita({ servidor, guardado });
      await despues.cuenta.sincronizar();
      mismos(datos(), demo);
      assert.equal(servidor.datos.tareas.length, demo.tareas.length);
      assert.equal(sinCuenta.existe(), false);
    }
  }
});

test("si no se puede comprobar que ha llegado igual, lo de aquí no se borra", async () => {
  const servidor = crearCuentaNueva();
  const demo = crearDatosDemo();
  const { cuenta, sinCuenta, datos } = await llegar(servidor, demo);
  const { fetch } = servidor;
  servidor.fetch = async (direccion, opciones) => {
    const respuesta = await fetch(direccion, opciones);
    // El servidor pierde una fila en silencio.
    if (opciones.method === "POST" && String(direccion).includes("/tareas")) servidor.datos.tareas.pop();
    return respuesta;
  };
  await assert.rejects(cuenta.empezarCon("aqui"));
  assert.deepEqual(sinCuenta.leer(), demo);
  // Cuando el servidor va bien, se sube lo que faltaba.
  servidor.fetch = fetch;
  await cuenta.sincronizar();
  mismos(datos(), demo);
  assert.equal(servidor.datos.tareas.length, demo.tareas.length);
  assert.equal(sinCuenta.existe(), false);
});

test("sin conexión no se cambia nada y se puede repetir", async () => {
  const servidor = crearCuentaNueva();
  const demo = crearDatosDemo();
  await subir(servidor, demo);
  const { cuenta, guardado, datos } = await llegar(servidor);
  servidor.conectado = false;
  await assert.rejects(cuenta.empezarCon("cuenta"));
  assert.equal(cuenta.lista(), false);
  assert.ok(!guardado.claves().some((clave) => clave.startsWith("cauce:datos")));
  servidor.conectado = true;
  await cuenta.empezarCon("cuenta");
  mismos(datos(), demo);
});

test("los datos de cualquier formato anterior se pueden subir, y su copia intacta pasa a la cuenta", async () => {
  for (const version of [1, 2, 3, 4, 5]) {
    const texto = readFileSync(new URL(`datos/version-${version}.json`, import.meta.url), "utf8");
    const servidor = crearCuentaNueva();
    const visita = crearVisita({ servidor });
    visita.guardado.setItem("cauce:datos", texto);
    const { cuenta, mirada, guardado, datos } = await llegar(servidor, null, visita);
    assert.equal(mirada.caso, "subir", `versión ${version}`);
    const antes = crearPersistenciaLocal(guardado).leer();
    await cuenta.empezarCon("aqui");
    mismos(datos(), antes);
    assert.equal(guardado.getItem(`cauce:datos:v${version}`), null);
    assert.equal(guardado.getItem(`cauce:datos:u:${cuenta.actual().id}:v${version}`), texto);
  }
});
