// Recorre la app de verdad: todas las pantallas y el apartado de cada módulo, sin datos y con ellos.
// Falla si algo no se pinta o si sale un texto roto, como «[object» o «undefined».
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { crearDatosVacios } from "../js/datos/almacen.js";
import { crearDatosDemo } from "../js/datos/demo.js";
import { MODULOS } from "../js/modulos/catalogo.js";
import { abrir, arrancar, comprobarPantalla, conModulos, direcciones, pantalla, ponerDatos, TODOS } from "./ayudas/app.js";

before(arrancar);

const CASOS = {
  "sin datos y solo con el plan": () => crearDatosVacios(),
  "sin datos y con todos los módulos": () => conModulos(crearDatosVacios(), TODOS),
  "con datos y todos los módulos": () => conModulos(crearDatosDemo(), TODOS),
  "con datos y los módulos apagados": () => conModulos(crearDatosDemo(), ["plan"]),
};

for (const [caso, crearDatos] of Object.entries(CASOS)) {
  test(`se pintan todas las pantallas ${caso}`, async () => {
    const datos = crearDatos();
    ponerDatos(datos);
    for (const ruta of direcciones(datos)) {
      await abrir(ruta);
      comprobarPantalla(ruta);
    }
  });
}

test("el apartado de cada módulo enseña su lista y permite añadir", async () => {
  ponerDatos(conModulos(crearDatosDemo(), TODOS));
  for (const { id, coleccion } of MODULOS.filter((modulo) => modulo.disponible && modulo.coleccion)) {
    await abrir(`modulo/${id}`);
    const botones = pantalla().querySelectorAll("button").map((boton) => boton.textContent || boton.getAttribute("aria-label"));
    for (const accion of ["Añadir", "Editar", "Borrar"]) assert.ok(botones.some((texto) => texto.startsWith(accion)), `${coleccion}: falta «${accion}»`);
  }
});

test("las direcciones antiguas siguen funcionando", async () => {
  ponerDatos(conModulos(crearDatosDemo(), TODOS));
  for (const [antigua, titulo] of [["renovaciones", "Recordatorios"], ["configurar/agua", "Agua"], ["configurar", "Mis módulos"]]) {
    await abrir(antigua);
    assert.equal(document.querySelector("h1").textContent, titulo);
  }
});
