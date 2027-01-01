// Las pantallas de la cuenta, con la app de verdad y el servidor de mentira.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { abrir, arrancar, asentar, comprobar, pantalla, servidor, ventana } from "./ayudas/app.js";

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
  for (let vuelta = 0; vuelta < 6; vuelta += 1) await asentar();
}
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

test("se entra, se ve la cuenta en Ajustes, se cambia la contraseña y se sale", async () => {
  await abrir("iniciar-sesion");
  escribir("correo", CORREO);
  escribir("contrasena", "mala");
  await enviar();
  assert.match(pantalla().querySelector(".formulario__error").textContent, /no son correctos/);
  escribir("contrasena", CLAVE);
  await enviar();
  await abrir("ajustes");
  assert.match(pantalla().textContent, new RegExp(CORREO));
  await pulsar("Cambiar contraseña");
  escribir("contrasena-actual", CLAVE);
  escribir("contrasena-nueva", "otra-de-prueba");
  await enviar(ventana().querySelector("form"));
  assert.equal(ventana(), null);
  await pulsar("Cerrar sesión");
  await pulsar("Cerrar sesión", ventana());
  for (let vuelta = 0; vuelta < 4; vuelta += 1) await asentar();
  await abrir("ajustes");
  assert.match(pantalla().textContent, /sin cuenta/);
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
