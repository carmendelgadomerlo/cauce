import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { buscarDibujo, DIBUJOS, dibujoPara, dibujosPara, ETIQUETA_MAXIMA, etiquetaCorta } from "../js/modulos/metas.js";
import { esDeLaApp } from "../js/plan/tablero.js";

const metaDe = (texto, opciones) => dibujoPara(texto, opciones)?.meta ?? null;

// Deseos como los escribiría cualquiera: con tildes, sin ellas y con faltas.
const FRASES = {
  gym: ["empezar el gym", "ir al gimnasio 3 veces por semana", "ir al jimnasio", "estar en forma", "hacer más ejercicio", "volver a entrenar", "ponerme fuerte"],
  familia: ["más tiempo con mi familia, dos niños, mi marido y yo", "pasar más tiempo con mis hijos", "tener un bebé", "ver más a mi madre", "mas tienpo en familia"],
  comer: ["comer saludable", "comer mejor", "aprender a cocinar", "perder peso", "llevar una alimentación sana", "cozinar mas en casa"],
  viaje: ["viajar", "biajar mucho", "un viaje a Japón", "unas vacaciones tranquilas", "conocer Nueva York", "ver mundo", "hacer el Camino de Santiago"],
  casa: ["comprarme una casa", "comprar una casa en la playa", "independizarme", "mudarme a un piso con luz", "terminar la reforma", "pagar la ipoteca"],
  trabajo: ["trabajar desde casa", "encontrar un trabajo mejor", "encontrar trabajo de desarrolladora", "cambiar de empleo", "travajar menos horas"],
  estudios: ["terminar la carrera", "aprobar las oposiciones", "aprovar el examen", "acabar el máster", "hacer un curso"],
  ahorro: ["ahorrar para un viaje", "aorrar 2000 euros", "quitarme las deudas"],
  leer: ["leer 12 libros", "leer mas", "volver a la biblioteca"],
  idiomas: ["aprender inglés", "hablar ingles con soltura", "sacarme el B2 de francés", "aprender ingels"],
  pareja: ["casarme", "más planes en pareja"],
  amistad: ["quedar más con mis amigas", "conocer gente nueva"],
  negocio: ["montar mi propio negocio", "emprender", "abrir una tienda"],
  coche: ["sacarme el carnet de conducir", "un coche nuevo"],
  playa: ["ir más a la playa", "aprender a nadar"],
  huerto: ["tener un huerto", "llenar la terraza de plantas"],
  mascota: ["adoptar un perro", "tener un gato"],
  crear: ["volver a pintar", "aprender a tocar la guitarra"],
  fuerte: ["correr una media maratón", "salir a correr"],
  calma: ["vivir con más calma", "dormir mejor", "menos estrés", "cuidarme más", "hacer yoga"],
};
const SIN_DIBUJO = ["que me toque la lotería", "ser feliz", "aprender a hablar en público", "ir a Marte", "ganar confianza", "ver una aurora boreal", "decir que no sin culpa", "hacer caso a mi intuición", "", "¡¡!!"];

test("más de 60 deseos habituales encuentran su dibujo, también con faltas", () => {
  assert.ok(Object.values(FRASES).flat().length >= 60);
  const fallos = Object.entries(FRASES).flatMap(([meta, frases]) => frases.filter((frase) => metaDe(frase) !== meta).map((frase) => `${frase}: ${metaDe(frase)} y no ${meta}`));
  assert.deepEqual(fallos, []);
});

test("si un deseo no encaja con ninguno, no se inventa", () => {
  for (const frase of SIN_DIBUJO) assert.equal(metaDe(frase), null, frase);
});

test("no se repite dibujo, y las personas llevan la figura elegida", () => {
  assert.equal(metaDe("viajar y ahorrar", { usados: new Set(["meta-viaje"]) }), "ahorro");
  assert.equal(metaDe("viajar a Roma", { usados: new Set(["meta-viaje"]) }), null);
  assert.deepEqual(["mujer", "hombre", "ninguna", null].map((figura) => dibujoPara("leer más", { figura }).id), ["meta-leer-mujer", "meta-leer-hombre", "meta-leer-mujer", "meta-leer-mujer"]);
});

test("están los 24 dibujos, y cada uno tiene su archivo y su acuarela", () => {
  const archivos = readdirSync(new URL("../assets/metas/", import.meta.url)).filter((uno) => uno.endsWith(".svg"));
  assert.deepEqual(DIBUJOS.map(({ ruta }) => ruta.split("/").at(-1)).sort(), archivos.sort());
  assert.equal(archivos.length, 24);
  for (const { id, acuarela, etiqueta } of DIBUJOS) {
    assert.ok(esDeLaApp(id) && etiqueta.length <= ETIQUETA_MAXIMA, id);
    assert.ok(existsSync(new URL(`../${acuarela}`, import.meta.url)), acuarela);
  }
});

test("los dibujos que encajan con lo escrito salen primero, con la figura elegida", () => {
  const primeros = (texto) => dibujosPara({ texto, figura: "mujer" }).filter((uno) => uno.encaja).map(({ id }) => id);
  const casos = { "Comprar un PISO": "meta-casa", "la hipoteca": "meta-casa", "Aprender inglés": "meta-idiomas", "Leer más libros": "meta-leer-mujer", "adoptar una perra": "meta-mascota" };
  for (const [texto, id] of Object.entries(casos)) assert.deepEqual(primeros(texto), [id], texto);
  assert.deepEqual(primeros("Marte"), [], "«mar» no está en «Marte»");
  // Con figura, una por meta. Sin ella, las dos, con nombres distintos.
  assert.deepEqual(["mujer", "hombre", "ninguna", null].map((figura) => dibujosPara({ figura }).length), [20, 20, 24, 24]);
  assert.equal(new Set(dibujosPara().map(({ nombre }) => nombre)).size, 24);
  // El que ya tiene la pieza sale siempre.
  assert.ok(dibujosPara({ figura: "mujer", actual: "meta-leer-hombre" }).some(({ id }) => id === "meta-leer-hombre"));
});

test("una pieza antigua saca su etiqueta de su texto o de su dibujo", () => {
  assert.equal(etiquetaCorta("Viajar en tren", "meta-viaje"), "Viajar en tren");
  assert.equal(etiquetaCorta("Ver los fiordos en tren con calma", "meta-viaje"), buscarDibujo("meta-viaje").etiqueta);
  assert.equal(etiquetaCorta("Una foto mía con un texto largo", "abc"), "Una foto mía con un…");
});
