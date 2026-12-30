// Recorridos de principio a fin en la app: lo que se pulsa, el mensaje y «Deshacer».
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { crearDatosDemo } from "../js/datos/demo.js";
import { aClave, sumarDias } from "../js/plan/fechas.js";
import { abrir, arrancar, asentar, conModulos, pantalla, ponerDatos, TODOS, ventana } from "./ayudas/app.js";

before(arrancar);

const HOY = aClave(new Date());
const leer = () => JSON.parse(localStorage.getItem("cauce:datos"));
const nombreDe = (control) => control.getAttribute("aria-label") || control.textContent.trim();
async function pulsar(nombre, donde = pantalla()) {
  const boton = donde.querySelectorAll("button").find((uno) => nombreDe(uno).startsWith(nombre));
  assert.ok(boton, `no encuentro «${nombre}»`);
  boton.click();
  await asentar();
}
const deshacer = () => pulsar("Deshacer", document.querySelector("#mensajes"));
async function empezar(ruta, cambio = {}) {
  ponerDatos({ ...conModulos(crearDatosDemo(), TODOS), ...cambio });
  await abrir(ruta);
}
async function enviar() {
  const formulario = ventana().querySelector("form");
  formulario.dispatchEvent(new Event("submit", { cancelable: true }));
  await asentar();
}

test("dejar a medias desde Inicio, y deshacer", async () => {
  await empezar("inicio", { tareas: [{ id: "t1", titulo: "Ordenar", fecha: HOY, minutos: 60, objetivoId: null, hecha: false }] });
  await pulsar("Dejar a medias");
  ventana().querySelectorAll("input")[1].value = "20";
  await enviar();
  assert.deepEqual(leer().tareas.map(({ minutos, hecha }) => [minutos, hecha]), [[20, true], [40, false]]);
  await deshacer();
  assert.deepEqual(leer().tareas.map(({ minutos, hecha }) => [minutos, hecha]), [[60, false]]);
});

test("un recordatorio rápido sin fecha queda pendiente de ponerla", async () => {
  await empezar("inicio", { renovaciones: [] });
  document.querySelector("#recordatorio-que").value = "Llamar al taller";
  document.querySelector(".rapido").dispatchEvent(new Event("submit", { cancelable: true }));
  await asentar();
  assert.deepEqual(leer().renovaciones.map(({ nombre, fecha }) => [nombre, fecha]), [["Llamar al taller", null]]);
  assert.match(pantalla().textContent, /1 pendiente de poner fecha/);
  await deshacer();
  assert.deepEqual(leer().renovaciones, []);
});

const crearRecordatorio = (mas) => ({ id: "r1", nombre: "Pedir cita dentista", categoria: "cita", fecha: HOY, fin: null, repeticion: "no", anios: 0, avisos: [], importe: 0, nota: "", historial: [], hecha: null, ...mas });

test("«Más tarde» lo quita de Inicio sin tocar su fecha", async () => {
  await empezar("inicio", { renovaciones: [crearRecordatorio()] });
  await pulsar("Recuérdamelo más tarde");
  await pulsar("Mañana", ventana());
  assert.deepEqual([leer().renovaciones[0].fecha, leer().renovaciones[0].pospuesto], [HOY, sumarDias(HOY, 1)]);
  assert.ok(!pantalla().querySelectorAll("button").some((uno) => nombreDe(uno).startsWith("Hecho: «Pedir cita")));
  await deshacer();
  assert.ok(pantalla().querySelectorAll("button").some((uno) => nombreDe(uno).startsWith("Hecho: «Pedir cita")));
});

test("al hacer «Pedir cita» ofrece crearla en el calendario", async () => {
  await empezar("inicio", { renovaciones: [crearRecordatorio()], citas: [] });
  await pulsar("Hecho: «Pedir cita");
  assert.ok(leer().renovaciones[0].hecha);
  await pulsar("Crear la cita", ventana());
  assert.equal(ventana().querySelector("#campo-titulo").value, "Dentista");
  ventana().close();
  await asentar();
});

test("al comprar un suplemento pregunta las tomas, y deshacer lo deja como estaba", async () => {
  const [suplemento] = crearDatosDemo().suplementos;
  await empezar("inicio", {
    suplementos: [{ ...suplemento, id: "s1", reponer: false, quedan: 3 }],
    renovaciones: [crearRecordatorio({ nombre: "Comprar", categoria: "comprar", suplementoId: "s1" })],
  });
  await pulsar("Hecho: «Comprar»");
  ventana().querySelector("input").value = "60";
  await enviar();
  assert.equal(leer().suplementos[0].quedan, 63);
  await deshacer();
  assert.deepEqual([leer().suplementos[0].quedan, Boolean(leer().renovaciones[0].hecha)], [3, false]);
});

test("un objetivo conseguido por sus horas pide cuántas más para seguir", async () => {
  const objetivo = { id: "o1", titulo: "Nadar", periodo: "anual", prioridad: "media", fechaLimite: sumarDias(HOY, 60), minutos: 60, minutosSemana: 0 };
  await empezar("vision/montana", { objetivos: [objetivo], tareas: [{ id: "t1", titulo: "Nadar", fecha: HOY, minutos: 60, objetivoId: "o1", hecha: true }] });
  await pulsar("Volver a poner en marcha");
  ventana().querySelectorAll("input")[0].value = "2";
  await enviar();
  assert.equal(leer().objetivos[0].minutos, 180);
  await deshacer();
  assert.equal(leer().objetivos[0].minutos, 60);
});

test("el vaso, el + y el − cambian el agua, y se deshace", async () => {
  await empezar("inicio", { agua: { objetivo: 3, dias: { [HOY]: [true, false, false] } } });
  const vasos = () => leer().agua.dias[HOY];
  await pulsar("Beber un vaso");
  assert.deepEqual(vasos(), [true, true, false]);
  await pulsar("Sumar un vaso");
  assert.ok(!pantalla().querySelectorAll("button").some((uno) => nombreDe(uno) === "Sumar un vaso de agua"), "con todos no hay +");
  await pulsar("Quitar el último vaso");
  assert.deepEqual(vasos(), [true, true, false]);
  await deshacer();
  assert.deepEqual(vasos(), [true, true, true]);
});

test("«Todos los días» marca los siete y, si ya están, los quita", async () => {
  await empezar("modulo/deporte", { deporte: [] });
  await pulsar("Añadir actividad");
  const dias = () => ventana().querySelector(".grupo__dias").querySelectorAll("input").filter(({ checked }) => checked).length;
  assert.equal(dias(), 0);
  await pulsar("Todos los días", ventana());
  assert.equal(dias(), 7);
  await pulsar("Quitar todos", ventana());
  assert.equal(dias(), 0);
  ventana().close();
  await abrir("modulo/suplementos");
  await pulsar("Añadir suplemento");
  assert.equal(dias(), 7, "lo nuevo empieza con todos");
  ventana().close();
  await asentar();
});

test("Inicio dice cuántos proyectos hay sin empezar y lleva a su apartado", async () => {
  const proyecto = (id, estado) => ({ id, nombre: id, estado, siguiente: "", minutos: 0 });
  await empezar("inicio", { proyectos: [proyecto("Uno", "en-marcha"), proyecto("Dos", "idea"), proyecto("Tres", "terminado")] });
  const enlace = pantalla().querySelectorAll("a").find((uno) => uno.textContent === "1 en idea");
  assert.equal(enlace.getAttribute("href"), "#/modulo/proyectos");
  assert.doesNotMatch(pantalla().textContent, /Dos|Tres/);
});

test("«Marcar todo» no marca lo que va por semana, y un paso se puede duplicar", async () => {
  const paso = (id, mas) => ({ id, nombre: id, producto: "", aparato: "", modo: "", momento: "manana", frecuencia: "diaria", dias: [1, 2, 3, 4, 5, 6, 7], veces: 0, ...mas });
  await empezar("modulo/skincare", { rutinas: {}, skincare: [paso("Limpieza"), paso("Luz", { frecuencia: "semana", veces: 2, aparato: "Lámpara", modo: "Azul" })] });
  assert.match(pantalla().textContent, /Lámpara · Azul · 0 de 2 esta semana/);
  await pulsar("Marcar todo");
  assert.deepEqual(leer().rutinas[HOY].filter(({ modulo }) => modulo === "skincare").map(({ hora }) => Boolean(hora)), [true, false]);
  await pulsar("Duplicar «Luz»");
  assert.equal(ventana().querySelector("#campo-modo").parentElement.hidden, false);
  ventana().querySelector("#campo-nombre").value = "Luz de noche";
  await enviar();
  assert.deepEqual(leer().skincare.map(({ nombre, veces }) => [nombre, veces]), [["Limpieza", 0], ["Luz", 2], ["Luz de noche", 2]]);
});
