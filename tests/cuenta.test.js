// Las pantallas de la cuenta, con la app de verdad y el servidor de mentira.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { crearDatosDemo } from "../js/datos/demo.js";
import { abrir, arrancar, asentar, comprobar, conModulos, pantalla, ponerDatos, servidor, TODOS, ventana } from "./ayudas/app.js";

const CORREO = "ana@ejemplo.test";
const CLAVE = "una-de-prueba";

before(async () => {
  await arrancar();
  servidor.alta(CORREO, CLAVE);
});

const escribir = (id, valor) => {
  document.querySelector(`#${id}`).value = valor;
};
async function enviar(formulario = pantalla().querySelector("form")) {
  formulario.dispatchEvent(new Event("submit", { cancelable: true }));
  // La librería tarda algo más que un guardado local.
  await esperar();
}
const esperar = async () => {
  // La librería cifra cosas, y eso lleva unos milisegundos de verdad.
  for (const hasta = Date.now() + 60; Date.now() < hasta; ) await asentar();
};
const pulsar = async (texto, donde = pantalla()) => {
  donde.querySelectorAll("button").find((boton) => boton.textContent === texto).click();
  await asentar();
};

test("sin cuenta, la entrada ofrece la demo, seguir sin cuenta e iniciar sesión, y no crear cuenta", async () => {
  await abrir("entrada");
  const texto = pantalla().textContent;
  for (const opcion of ["Ver demo", "Seguir con mis datos", "Iniciar sesión", "Cauce está en pruebas"]) assert.ok(texto.includes(opcion), opcion);
  assert.ok(!pantalla().querySelector('a[href="#/crear-cuenta"]'));
  await abrir("crear-cuenta");
  assert.match(pantalla().textContent, /Cauce está en pruebas/);
  assert.equal(pantalla().querySelector("form"), null);
});

test("los campos sirven para los gestores de contraseñas", async () => {
  await abrir("iniciar-sesion");
  assert.equal(document.querySelector("#correo").getAttribute("autocomplete"), "username");
  assert.equal(document.querySelector("#contrasena").getAttribute("autocomplete"), "current-password");
  assert.equal(document.querySelector("#contrasena").type, "password");
});

test("se entra, se sube lo de aquí, se ve la cuenta en Ajustes, se cambia la contraseña y se sale", async () => {
  const datos = conModulos(crearDatosDemo(), TODOS);
  ponerDatos(datos);
  await abrir("iniciar-sesion");
  escribir("correo", CORREO);
  escribir("contrasena", "mala");
  await enviar();
  assert.match(pantalla().querySelector(".formulario__error").textContent, /no son correctos/);
  escribir("contrasena", CLAVE);
  await enviar();
  assert.equal(location.hash, "#/primera-vez");
  assert.match(pantalla().textContent, new RegExp(`${datos.tareas.length} tareas`));
  comprobar("primera vez");
  await abrir("inicio");
  assert.equal(location.hash, "#/primera-vez", "antes de usar la app hay que elegir");
  await esperar();
  await pulsar("Sí, súbelo");
  await esperar();
  assert.equal(location.hash, "#/inicio");
  assert.equal(servidor.datos.tareas.length, datos.tareas.length);
  assert.equal(localStorage.getItem("cauce:datos"), null, "ya es de la cuenta");
  comprobar("inicio con cuenta");
  await abrir("ajustes");
  assert.match(pantalla().textContent, new RegExp(CORREO));
  await pulsar("Sincronizar ahora");
  await esperar();
  assert.match(pantalla().textContent, /Todo está al día/);
  await pulsar("Cambiar contraseña");
  escribir("contrasena-actual", CLAVE);
  escribir("contrasena-nueva", "otra-de-prueba");
  await enviar(ventana().querySelector("form"));
  assert.equal(ventana(), null);
  await pulsar("Cerrar sesión");
  await esperar();
  await pulsar("Cerrar sesión", ventana());
  await esperar();
  assert.equal(location.hash, "#/entrada");
  assert.deepEqual(localStorage.claves(), []);
  assert.match(pantalla().textContent, /Seguir sin cuenta/);
});

test("recuperar la contraseña responde igual haya o no cuenta", async () => {
  const respuestas = [];
  for (const correo of [CORREO, "nadie@ejemplo.test"]) {
    await abrir("recuperar-contrasena");
    escribir("correo", correo);
    await enviar();
    respuestas.push(pantalla().textContent);
    comprobar("recuperar");
  }
  assert.equal(respuestas[0], respuestas[1]);
  assert.match(respuestas[0], /te llegará un enlace/);
});

test("la demo no pide registro, no habla con Supabase y no guarda nada", async () => {
  await abrir("entrada");
  const pedidas = servidor.pedidas.length;
  const claves = localStorage.claves();
  await pulsar("Ver demo");
  await esperar();
  assert.equal(location.hash, "#/inicio");
  for (const ruta of ["inicio", "vision", "ajustes"]) await abrir(ruta);
  assert.doesNotMatch(pantalla().textContent, /Iniciar sesión|Cerrar sesión/);
  document.dispatchEvent(new Event("visibilitychange"));
  await esperar();
  assert.equal(servidor.pedidas.length, pedidas);
  assert.deepEqual(localStorage.claves(), claves);
});
