// Lo que no puede pasar: claves secretas en el repositorio, scripts de fuera, datos de la nube sin revisar y
// datos personales en la consola.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { crearDatosVacios } from "../js/datos/almacen.js";
import { CLAVE_PUBLICA, URL_PROYECTO } from "../js/datos/conexion.js";
import { crearDatosDemo } from "../js/datos/demo.js";
import { aDatos, aFilas } from "../js/datos/filas.js";
import { crearPersistenciaLocal } from "../js/datos/local.js";
import { CLAVE, CORREO, crearVisita } from "./ayudas/dispositivo.js";
import { crearServidor } from "./ayudas/servidor.js";

const RAIZ = fileURLToPath(new URL("../", import.meta.url));
const leer = (archivo) => readFileSync(new URL(`../${archivo}`, import.meta.url), "utf8");
/** Lo que está en Git y lo que está a punto de entrar. Lo ignorado, como .env, no sube. */
const archivos = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], { cwd: RAIZ, encoding: "utf8" })
  .split("\0")
  .filter((archivo) => archivo && existsSync(new URL(`../${archivo}`, import.meta.url)));
const DE_TEXTO = /\.(js|mjs|cjs|ts|json|html|css|md|sql|svg|txt|toml|ya?ml|webmanifest|example)$|(^|\/)\.[^/]+$/;

/** Las claves secretas que hay en un texto. Las `service_role` antiguas van dentro de un JWT. */
function buscarSecretos(texto) {
  const claras = texto.match(/sb_secret_[\w-]{10,}|postgres(?:ql)?:\/\/[^\s:/@]+:[^\s@[\]]+@|-----BEGIN [A-Z ]*PRIVATE KEY-----/g) ?? [];
  const jwt = (texto.match(/eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/g) ?? []).filter((uno) => /service_role/.test(Buffer.from(uno.split(".")[1], "base64url").toString()));
  return [...claras, ...jwt];
}

test("no hay claves secretas en el repositorio", () => {
  // Se montan a trozos para que esta prueba no se encuentre a sí misma.
  const enBase64 = (dato) => Buffer.from(JSON.stringify(dato)).toString("base64url");
  const malas = [["sb", "secret", "abcdefghij0123456789"].join("_"), ["postgres", "://postgres:", "clave", "@db.ejemplo.test"].join(""), [enBase64({ alg: "HS256" }), enBase64({ role: "service_role" }), "firma-inventada"].join(".")];
  for (const mala of malas) assert.equal(buscarSecretos(`clave = "${mala}"`).length, 1, "el buscador tiene que reconocerlas");

  const revisados = archivos.filter((archivo) => DE_TEXTO.test(archivo));
  assert.ok(revisados.length > 100);
  for (const archivo of revisados) assert.equal(buscarSecretos(leer(archivo)).length, 0, archivo);
  assert.ok(!archivos.some((archivo) => /(^|\/)\.env(\.(?!example)|$)/.test(archivo)), ".env no se sube");
  assert.match(CLAVE_PUBLICA, /^sb_publishable_/);
});

test("la página solo carga cosas propias y solo se conecta al proyecto", () => {
  const pagina = leer("index.html");
  const [, politica] = /Content-Security-Policy" content="([^"]+)"/.exec(pagina);
  const reglas = Object.fromEntries(politica.split("; ").map((regla) => [regla.split(" ")[0], regla.split(" ").slice(1)]));
  assert.deepEqual(reglas["default-src"], ["'none'"]);
  assert.deepEqual(reglas["script-src"], ["'self'"]);
  assert.deepEqual(reglas["style-src"], ["'self'"]);
  assert.deepEqual(reglas["connect-src"], ["'self'", URL_PROYECTO]);
  assert.ok(!politica.includes("unsafe") && !politica.includes("*"));
  // La política va antes que cualquier cosa que se cargue.
  assert.ok(pagina.indexOf("Content-Security-Policy") < pagina.search(/<(link|script)/));
  assert.doesNotMatch(pagina, /<script(?![^>]* src=)|<style| style=| on\w+="|(?:src|href)="(?:https?:)?\/\//);
});

test("el código no escribe en la consola ni pinta HTML", () => {
  for (const archivo of archivos.filter((uno) => /^js\/(?!externos\/).*\.js$/.test(uno))) {
    assert.doesNotMatch(leer(archivo), /\bconsole\.|innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/, archivo);
  }
});

test("lo que llega de la nube pasa por la misma revisión que una copia", () => {
  const poner = (tabla, cambios) => {
    const filas = aFilas(crearDatosDemo());
    const [id, fila] = [...filas[tabla]][0];
    filas[tabla].set(id, { ...fila, ...cambios });
    return () => aDatos(filas, crearDatosVacios());
  };
  assert.doesNotThrow(poner("tareas", {}));
  for (const [tabla, cambios] of [
    ["guardados", { enlace: "javascript:alert(1)" }],
    ["tareas", { minutos: "30" }],
    ["tareas", { titulo: "a".repeat(5000) }],
    ["tareas", { fecha: "mañana" }],
    ["objetivos", { periodo: "siempre" }],
  ]) {
    assert.throws(poner(tabla, cambios), undefined, `${tabla}: ${JSON.stringify(cambios)}`);
  }
});

test("si en la nube hay algo que no vale, no se toca lo de aquí, y los errores no llevan datos personales", async () => {
  const servidor = crearServidor();
  servidor.alta(CORREO, CLAVE);
  const visita = crearVisita({ servidor });
  crearPersistenciaLocal(visita.guardado).escribir(crearDatosDemo());
  await visita.cuenta.entrar(CORREO, CLAVE);
  await visita.cuenta.empezarCon("aqui");
  const antes = visita.datos();
  Object.assign(servidor.datos.guardados[0], { enlace: "javascript:alert(1)", updated_at: "2030-01-01T00:00:00+00:00" });
  const error = await visita.cuenta.sincronizar().then(() => null, (fallo) => fallo);
  assert.ok(error);
  assert.deepEqual(visita.datos(), antes);
  const otro = await visita.sesion.entrar(CORREO, "no-es-esta").then(() => null, (fallo) => fallo);
  for (const uno of [error, otro]) {
    const texto = `${uno.message} ${uno.stack} ${JSON.stringify(uno)}`;
    for (const secreto of [CORREO, CLAVE, "javascript:", visita.cuenta.actual().id]) assert.ok(!texto.includes(secreto), secreto);
  }
});
