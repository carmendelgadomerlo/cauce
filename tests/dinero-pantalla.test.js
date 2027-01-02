// «Mi dinero» en pantalla: cifras ocultas y visibles, añadir una cuenta, ponerla al día y deshacer.
import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { crearDatosVacios } from "../js/datos/almacen.js";
import { crearDatosDemo } from "../js/datos/demo.js";
import { escribirEuros } from "../js/plan/dinero.js";
import { abrir, arrancar, asentar, conModulos, pantalla, ponerDatos, TODOS, ventana } from "./ayudas/app.js";

before(arrancar);
beforeEach(() => localStorage.removeItem("cauce:cifras"));

const guardados = () => JSON.parse(localStorage.getItem("cauce:datos"));
const boton = (texto, donde = ventana() ?? pantalla()) => {
  const suyo = donde.querySelectorAll("button").find((uno) => uno.textContent === texto || uno.getAttribute("aria-label") === texto);
  assert.ok(suyo, `no está el botón «${texto}»`);
  return suyo;
};
const pulsar = async (texto, donde) => {
  boton(texto, donde).click();
  await asentar();
};
const campo = (id) => ventana().querySelector(`#${id}`);
const escribir = (id, texto) => {
  campo(id).value = texto;
  campo(id).dispatchEvent(new Event("input"));
};
const guardar = async () => {
  ventana().querySelector("form").dispatchEvent(new Event("submit", { cancelable: true }));
  await asentar();
};
/** Todo lo que hay en la página: textos, atributos y lo escrito en los campos. */
const todo = () => [document.body.textContent, ...[...document.body.recorrer()].flatMap((nodo) => [...(nodo.atributos?.values() ?? [])])].join("\n");

const conDemo = () => {
  const datos = conModulos(crearDatosDemo(), TODOS);
  datos.dinero = { tarjeta: true };
  ponerDatos(datos);
  return datos;
};
const vacio = () => ponerDatos(conModulos(crearDatosVacios(), TODOS));

test("la primera vez las cifras están ocultas: no están en ningún sitio de la página", async () => {
  const datos = conDemo();
  const importes = new Set(Object.values(datos.saldos).flatMap((dia) => Object.values(dia).map(({ saldo }) => escribirEuros(saldo))));
  const revisar = (donde) => {
    const texto = todo();
    assert.doesNotMatch(texto, /\d\s?€/, donde);
    for (const importe of importes) assert.ok(!texto.includes(importe) && !texto.includes(Number(importe.replace(",", ".")).toLocaleString("es-ES", { minimumFractionDigits: 2 })), `${donde}: sale un importe`);
  };
  await abrir("dinero");
  assert.match(pantalla().textContent, /Cifra oculta/);
  assert.match(pantalla().textContent, /\d+ %/, "los porcentajes sí se ven");
  assert.ok(pantalla().querySelector(".grafica__linea"), "la línea sí se ve");
  assert.ok(pantalla().querySelector("table"));
  revisar("Mi dinero");
  for (const nombre of ["Poner al día", "Ver anteriores", "Añadir una cuenta", `Editar «${datos.cuentas[2].nombre}»`]) {
    await pulsar(nombre, pantalla());
    revisar(nombre);
    ventana().close();
    await asentar();
  }
  await abrir("inicio");
  const tarjeta = pantalla().querySelectorAll(".cifra--oculta");
  assert.ok(tarjeta.length >= 1, "la tarjeta de Inicio sigue el mismo interruptor");
  await pulsar("Ver cifras");
  assert.match(pantalla().textContent, /\d\s?€/);
});

test("al verlas se recuerda en el dispositivo, y no va en los datos", async () => {
  conDemo();
  await abrir("dinero");
  await pulsar("Ver cifras");
  assert.match(pantalla().textContent, /\d,\d\d\s?€/);
  assert.equal(localStorage.getItem("cauce:cifras"), "visibles");
  assert.ok(!("cifras" in guardados()));
  await pulsar("Ocultar cifras");
  assert.doesNotMatch(todo(), /\d\s?€/);
});

test("añadir una cuenta: si el importe se puede leer de dos formas, pregunta", async () => {
  vacio();
  localStorage.setItem("cauce:cifras", "visibles");
  await abrir("dinero");
  await pulsar("Añadir una cuenta");
  escribir("campo-nombre", "Hucha de prueba");
  escribir("campo-saldo", "1.500");
  await guardar();
  assert.ok(ventana(), "no guarda hasta saberlo");
  assert.equal(guardados().cuentas.length, 0);
  const opciones = campo("campo-saldo-fallo").querySelectorAll("button");
  assert.ok(opciones.length >= 1);
  opciones[0].click();
  await guardar();
  assert.equal(ventana(), null);
  const [cuenta] = guardados().cuentas;
  assert.equal(Object.values(guardados().saldos)[0][cuenta.id].saldo, 150_000);
  assert.match(pantalla().textContent, /1\.500,00\s?€/);
  assert.match(pantalla().textContent, /La línea saldrá/);
});

test("si el nombre parece un IBAN o una tarjeta, no se guarda y dice por qué", async () => {
  vacio();
  await abrir("dinero");
  await pulsar("Añadir una cuenta");
  escribir("campo-nombre", "ES91 2100 0418 4502 0005 1332"); // El de ejemplo de la norma, no es de nadie.
  escribir("campo-saldo", "10");
  await guardar();
  assert.ok(ventana());
  assert.match(ventana().querySelector(".formulario__error").textContent, /número/i);
  assert.equal(guardados().cuentas.length, 0);
});

test("poner al día con las cifras ocultas: lo vacío no cambia, y se puede deshacer", async () => {
  const antes = conDemo();
  const hoy = new Date().toLocaleDateString("sv");
  await abrir("dinero");
  await pulsar("Poner al día");
  const [primera, segunda] = antes.cuentas;
  escribir(`saldo-${primera.id}`, "20,10");
  await guardar();
  const puesto = guardados().saldos[hoy];
  assert.equal(puesto[primera.id].saldo, 2010);
  const ultimo = Object.keys(antes.saldos).sort().at(-1);
  assert.equal(puesto[segunda.id].saldo, antes.saldos[ultimo][segunda.id].saldo);
  assert.doesNotMatch(todo(), /\d\s?€/, "el mensaje tampoco lleva cifras");
  await pulsar("Deshacer", document.body);
  assert.deepEqual(guardados().saldos, antes.saldos);
});

test("con una fecha pasada se rellena con lo que se sabía entonces", async () => {
  const datos = conDemo();
  localStorage.setItem("cauce:cifras", "visibles");
  await abrir("dinero");
  await pulsar("Poner al día");
  const dia = Object.keys(datos.saldos).sort()[3];
  const [cuenta] = datos.cuentas;
  campo("dia-saldos").value = dia;
  campo("dia-saldos").dispatchEvent(new Event("change"));
  assert.equal(campo(`saldo-${cuenta.id}`).value, escribirEuros(datos.saldos[dia][cuenta.id].saldo));
  assert.match(ventana().textContent, /Ese día ya tiene saldos/);
  campo("dia-saldos").value = "2999-01-01";
  await guardar();
  assert.match(ventana().textContent, /no puede ser posterior a hoy/);
});

test("ver las cifras desde una ventana y cancelar deja la pantalla al día", async () => {
  conDemo();
  await abrir("dinero");
  await pulsar("Poner al día");
  await pulsar("Ver cifras");
  assert.match(campo(`saldo-${guardados().cuentas[0].id}`).value, /\d,\d\d/);
  await pulsar("Cancelar");
  assert.match(pantalla().textContent, /\d,\d\d\s?€/);
});

test("el recordatorio y la tarjeta de Inicio están apagados hasta que se eligen", async () => {
  const datos = conModulos(crearDatosDemo(), TODOS);
  ponerDatos(datos);
  await abrir("inicio");
  assert.equal(pantalla().querySelectorAll(".cifra--oculta").length, 0);
  await abrir("dinero");
  const [recordar, inicio] = pantalla().querySelectorAll('input[type="checkbox"]');
  assert.ok(!recordar.checked && !inicio.checked);
  recordar.click();
  await asentar();
  assert.ok(guardados().renovaciones.some(({ nombre, titulo }) => (nombre ?? titulo) === "Poner al día mi dinero"));
});

test("las cifras no salen en Estadísticas, en el calendario ni en el tablero", async () => {
  conDemo();
  localStorage.setItem("cauce:cifras", "visibles");
  for (const ruta of ["estadisticas", "calendario", "vision/tablero"]) {
    await abrir(ruta);
    assert.doesNotMatch(pantalla().textContent, /En total|sobre lo aportado|4\.484,50/, ruta);
  }
});
