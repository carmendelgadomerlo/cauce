// Recorridos de principio a fin en la app: lo que se pulsa, el mensaje y «Deshacer».
import assert from "node:assert/strict";
import { before, mock, test } from "node:test";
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
/** Marca o desmarca la casilla de la fila que empieza por ese texto. */
async function marcar(texto, donde = pantalla()) {
  const casilla = donde.querySelectorAll('input[type="checkbox"]').find((una) => una.parentElement.textContent.trim().startsWith(texto));
  assert.ok(casilla, `no encuentro la casilla «${texto}»`);
  casilla.click();
  await asentar();
}
const seVe = (texto) => pantalla().textContent.split(texto).length - 1;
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

/** Abre Inicio con toda la lista de «Hoy» a la vista. */
async function empezarInicio(cambio) {
  await empezar("inicio", cambio);
  if (seVe("que faltan") || seVe("el que falta")) await pulsar("Ver ");
}

test("dejar a medias desde Inicio, y deshacer", async () => {
  await empezar("inicio", { tareas: [{ id: "t1", titulo: "Ordenar", fecha: HOY, minutos: 60, objetivoId: null, hecha: false }] });
  await pulsar("Dejar a medias «Ordenar»");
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

const crearRecordatorio = (mas) => ({ id: "r1", nombre: "Pedir cita dentista", categoria: "cita", fecha: HOY, fin: null, repeticion: "no", anios: 0, antelacion: "0", importe: 0, nota: "", historial: [], hecha: null, ...mas });

test("«Más tarde» lo quita de Inicio sin tocar su fecha", async () => {
  await empezarInicio({ renovaciones: [crearRecordatorio()] });
  await pulsar("Recuérdamelo más tarde");
  await pulsar("Mañana", ventana());
  assert.deepEqual([leer().renovaciones[0].fecha, leer().renovaciones[0].pospuesto], [HOY, sumarDias(HOY, 1)]);
  assert.equal(seVe("Pedir cita dentista"), 0);
  assert.equal(seVe("Ver el que falta"), 1);
  await deshacer();
  assert.equal(seVe("Pedir cita dentista · vence hoy"), 1);
});

test("al hacer «Pedir cita» ofrece crearla en el calendario", async () => {
  await empezarInicio({ renovaciones: [crearRecordatorio()], citas: [] });
  await marcar("Pedir cita");
  assert.ok(leer().renovaciones[0].hecha);
  await pulsar("Crear la cita", ventana());
  assert.equal(ventana().querySelector("#campo-titulo").value, "Dentista");
  ventana().close();
  await asentar();
});

test("al comprar un suplemento pregunta las tomas, y deshacer lo deja como estaba", async () => {
  const [suplemento] = crearDatosDemo().suplementos;
  await empezarInicio({
    suplementos: [{ ...suplemento, id: "s1", reponer: false, quedan: 3 }],
    renovaciones: [crearRecordatorio({ nombre: "Comprar", categoria: "comprar", suplementoId: "s1" })],
  });
  await marcar("Comprar ·");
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

test("en Inicio nada sale dos veces: ni el deporte, ni los libros, ni los recordatorios", async () => {
  const recordatorio = (id, dias, antelacion) => crearRecordatorio({ id, nombre: `Aviso ${id}`, categoria: "otros", fecha: sumarDias(HOY, dias), antelacion });
  await empezar("inicio", {
    citas: [],
    suplementos: [],
    tareas: [{ id: "t1", titulo: "Ordenar", fecha: HOY, minutos: 90, objetivoId: null, modo: "", exigente: false, hecha: false }],
    objetivos: [],
    proyectos: [],
    recolocacion: { dia: null, deshecho: false, cambios: [] },
    deporte: [{ id: "d1", tipo: "yoga", nota: "", dias: [1, 2, 3, 4, 5, 6, 7], minutos: 60 }],
    actividades: {},
    renovaciones: [recordatorio("a", 12, "15"), recordatorio("b", 0, "0"), ...[20, 21, 22, 23, 24, 25, 26].map((dias) => recordatorio(`c${dias}`, dias, "3"))],
  });
  const estado = () => pantalla().querySelector(".hoy__estado")?.textContent;
  assert.equal(estado(), "Quedan 2 h 30 min, con 1 h de deporte");
  assert.deepEqual([seVe("Yoga"), seVe("Leer 20 páginas"), seVe("Aviso a"), seVe("Aviso c20")], [1, 0, 1, 1]);
  assert.equal(seVe("Aviso a · vence en 12 días"), 1);
  assert.equal(seVe("Aviso b · vence hoy"), 1);
  assert.equal(seVe("Aviso c25"), 0);
  assert.equal(seVe("Ver los 2 que faltan"), 1);
  // Al marcar el deporte, su hora se resta una sola vez.
  await marcar("Yoga");
  assert.equal(estado(), "Quedan 1 h 30 min");
  await marcar("Ordenar");
  assert.equal(estado(), undefined, "quedan recordatorios");
  await marcar("Aviso a");
  await marcar("Aviso b");
  assert.equal(estado(), "Todo hecho");
});

test("«Hoy» enseña siete y abre el resto; las citas van arriba, por hora, y tienen tick", async () => {
  const cita = (id, hora) => ({ id, titulo: `Cita ${id}`, fecha: HOY, hora, tipo: "otro", nota: "" });
  const tareas = Array.from({ length: 9 }, (_, n) => ({ id: `t${n}`, titulo: `Tarea ${n}`, fecha: HOY, minutos: 0, objetivoId: null, modo: "", exigente: false, hecha: false }));
  await empezar("inicio", { citas: [cita("b", "18:00"), cita("a", "09:00")], tareas, objetivos: [], proyectos: [], deporte: [], suplementos: [], renovaciones: [], actividades: {}, rutinas: {} });
  const filas = () => pantalla().querySelector(".hoy__lista").querySelectorAll('input[type="checkbox"]').map((una) => una.parentElement.textContent.trim().split("  ")[0].split(" Otro")[0]);
  assert.deepEqual([filas().length, ...filas().slice(0, 3)], [7, "09:00 · Cita a", "18:00 · Cita b", "Tarea 0"]);
  await pulsar("Ver los 4 que faltan");
  assert.equal(filas().length, 11);
  await marcar("09:00");
  assert.deepEqual(leer().citas.map(({ hecha }) => Boolean(hecha)), [false, true]);
  assert.equal(filas().length, 11, "sigue abierta");
  await marcar("09:00");
  assert.ok(!("hecha" in leer().citas[1]));
});

test("varios suplementos del mismo momento van juntos: cada uno con su tick, y marcarlos todos se pregunta", async () => {
  const [base] = crearDatosDemo().suplementos;
  const uno = (id, momento) => ({ ...base, id, nombre: id, nota: "", dias: [1, 2, 3, 4, 5, 6, 7], reponer: false, tomas: [{ id: "1", momento, hora: null }] });
  await empezarInicio({ suplementos: [uno("Uno", "manana"), uno("Dos", "manana"), uno("Tres", "manana"), uno("Solo", "noche")], rutinas: {} });
  const marcados = () => leer().rutinas[HOY].filter(({ modulo, hora }) => modulo === "suplementos" && hora).map(({ titulo }) => titulo);
  const grupo = () => pantalla().querySelector('[aria-label="Suplementos de la mañana: marcar todos"]');
  const pulsarGrupo = async (respuesta) => {
    grupo().click();
    await asentar();
    await pulsar(respuesta, ventana());
  };
  assert.equal(pantalla().querySelector("#tomas-manana").hidden, true);
  await pulsar("Suplementos de la mañana");
  assert.equal(pantalla().querySelector("#tomas-manana").hidden, false);
  await marcar("Dos");
  assert.deepEqual(marcados(), ["Dos"]);
  assert.equal(pantalla().querySelector("#tomas-manana").hidden, false, "sigue abierto");
  await pulsarGrupo("Cancelar");
  assert.deepEqual([marcados(), grupo().checked], [["Dos"], false]);
  await pulsarGrupo("Marcar");
  assert.deepEqual(marcados(), ["Uno", "Dos", "Tres"]);
  await deshacer();
  assert.deepEqual(marcados(), ["Dos"]);
  await marcar("Solo"); // El único de su momento va suelto.
  assert.deepEqual(marcados(), ["Dos", "Solo"]);
});

test("lo que hoy no toca y lo que falta por configurar salen en una línea, al final", async () => {
  const otroDia = [(new Date().getDay() % 7) + 1];
  await empezar("inicio", { deporte: [{ id: "d1", tipo: "yoga", nota: "", dias: otroDia, minutos: 60 }], actividades: {}, suplementos: [], rutinas: {}, libros: [] });
  const linea = () => pantalla().querySelector(".no-toca").textContent;
  assert.match(linea(), /^Hoy no toca: deporte \(el .+, yoga\)\.Por configurar: Suplementos, Libros\.$/);
  assert.equal(pantalla().querySelectorAll(".deportista").length, 0);
  await empezar("inicio");
  assert.equal(pantalla().querySelectorAll(".no-toca").length, seVe("Hoy no toca") ? 1 : 0);
});

test("cancelar la siguiente fecha deja el recordatorio sin marcar", async () => {
  await empezarInicio({ renovaciones: [crearRecordatorio({ repeticion: "1" })] });
  await marcar("Pedir cita");
  await pulsar("Cancelar", ventana());
  assert.ok(!leer().renovaciones[0].hecha);
  assert.equal(seVe("Pedir cita dentista · vence hoy"), 1);
});

test("«Tus días» cuenta lo hecho, y el color se cambia a mano y vuelve a salir solo", async () => {
  await empezar("inicio", { agua: { objetivo: 2, dias: {} }, actividades: {}, rutinas: {}, tareas: [], objetivos: [], proyectos: [], animo: {}, deporte: [], suplementos: [], skincare: [], libros: [] });
  assert.equal(seVe("Desde las 18:00"), 0);
  await pulsar("Sumar un vaso");
  assert.match(pantalla().querySelector(".dias__texto").textContent, /1 vaso$/);
  const hoy = () => pantalla().querySelector('[aria-current="date"]').getAttribute("aria-label");
  assert.match(hoy(), /: Buena parte$/);
  await pulsar("Algo");
  assert.match(hoy(), /: Algo$/);
  await pulsar("Volver al automático");
  assert.match(hoy(), /: Buena parte$/);
  assert.deepEqual(leer().animo, {});
});

test("deporte: pregunta una vez la figura y enseña solo una, la de lo que falta", async () => {
  const uno = (id, tipo) => ({ id, tipo, nota: "", dias: [1, 2, 3, 4, 5, 6, 7], minutos: 30 });
  await empezar("inicio", { preferencias: { ...conModulos(crearDatosDemo(), TODOS).preferencias, figura: null }, actividades: {}, deporte: [uno("a", "yoga"), uno("b", "correr")] });
  const figuras = () => pantalla().querySelectorAll(".deportista").map((una) => una.getAttribute("src"));
  assert.deepEqual([figuras(), seVe("¿Qué figura prefieres?")], [[], 1]);
  await pulsar("Hombre");
  assert.deepEqual([figuras(), seVe("¿Qué figura prefieres?")], [["assets/deporte/yoga-hombre.svg"], 0]);
  assert.equal(pantalla().querySelector(".deportista").getAttribute("alt"), "");
  await marcar("Yoga");
  assert.deepEqual(figuras(), ["assets/deporte/correr-hombre.svg"]);
  await empezar("modulo/deporte", leer());
  await pulsar("Sin dibujo");
  assert.equal(leer().preferencias.figura, "ninguna");
});

test("tablero: se escribe lo que se quiere y sale hecho; un trozo se cambia, se convierte en objetivo y se quita", async () => {
  const objetivos = crearDatosDemo().objetivos.slice(0, 1);
  await empezar("vision/tablero", { tablero: {}, objetivos, proyectos: [] });
  const cuadro = () => pantalla().querySelector("#deseos");
  const piezas = () => Object.values(leer().tablero)[0].piezas.map(({ texto, etiqueta, foto, objetivoId }) => [texto, etiqueta, foto, objetivoId]);
  const montar = async (...deseos) => {
    cuadro().value = deseos.join("\n");
    pantalla().querySelector("form").dispatchEvent(new Event("submit", { cancelable: true }));
    await asentar();
  };
  await montar();
  assert.equal(seVe("Escribe al menos un deseo."), 1);
  await montar("1", "2", "3", "4", "5", "6", "7");
  assert.equal(seVe("Caben 6 deseos y has escrito 7"), 1);

  cuadro().value = "Una casa con luz";
  const traer = pantalla().querySelector("#traer-objetivo");
  traer.value = objetivos[0].id;
  traer.dispatchEvent(new Event("change"));
  assert.equal(cuadro().value, `Una casa con luz\n${objetivos[0].titulo}`);
  await montar("Una casa con luz", objetivos[0].titulo, "Ir a Marte");
  const suyo = piezas()[1];
  assert.deepEqual([suyo[0], suyo[3]], [objetivos[0].titulo, objetivos[0].id]);
  assert.deepEqual([piezas()[0], piezas()[2]], [["Una casa con luz", "casa", "meta-casa", null], ["Ir a Marte", "", null, null]]);
  const deseos = pantalla().querySelector('[aria-labelledby="titulo-deseos"]');
  for (const [texto] of piezas()) assert.ok(deseos.textContent.includes(texto), texto);

  await pulsar("Cambiar: Una casa con luz");
  await pulsar("Convertir en objetivo", ventana());
  assert.equal(ventana().querySelector("#campo-titulo").value, "Una casa con luz");
  ventana().querySelector("#campo-fechaLimite").value = sumarDias(HOY, 90);
  await enviar();
  const nuevo = leer().objetivos.at(-1);
  assert.deepEqual([nuevo.titulo, nuevo.periodo, piezas()[0][3]], ["Una casa con luz", "anual", nuevo.id]);

  await pulsar("Cambiar: Ir a Marte");
  assert.match(ventana().textContent, /Mejor sin fotos de personas, y menos de niños/);
  for (const opcion of ventana().querySelectorAll('input[type="radio"]')) opcion.checked = opcion.value === "meta-viaje";
  ventana().querySelector("#campo-etiqueta").value = "Marte";
  await enviar();
  assert.deepEqual(piezas()[2], ["Ir a Marte", "Marte", "meta-viaje", null]);

  const semilla = () => Object.values(leer().tablero)[0].semilla;
  await pulsar("Otra composición");
  assert.equal(semilla(), 1);
  await deshacer();
  assert.equal(semilla(), 0);

  await montar("Una casa con luz", "Ir a Marte");
  assert.match(ventana().textContent, /Ya no está en tu lista/);
  await pulsar("Cancelar", ventana());
  assert.equal(piezas().length, 3);
  await montar("Una casa con luz", "Ir a Marte");
  await pulsar("Quitar", ventana());
  assert.deepEqual(piezas().map(([texto]) => texto), ["Una casa con luz", "Ir a Marte"]);
  await pulsar("Cambiar: Ir a Marte");
  await pulsar("Quitar del tablero", ventana());
  await pulsar("Quitar", ventana());
  assert.equal(piezas().length, 1);
});

test("tablero: en diciembre se empieza el que viene, y uno anterior solo se mira", async () => {
  mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 10, 10) });
  try {
    const antes = { 2025: { semilla: 0, piezas: [{ id: "a", tipo: "foto", texto: "Viajar", etiqueta: "viajar", foto: "meta-viaje", objetivoId: null }] } };
    await empezar("vision/tablero", { tablero: antes });
    await pulsar("Ir al tablero de 2027");
    assert.equal(seVe("¿Qué quieres para 2027?"), 1);
    pantalla().querySelector("#deseos").value = "Con calma";
    pantalla().querySelector("form").dispatchEvent(new Event("submit", { cancelable: true }));
    await asentar();
    assert.deepEqual(Object.keys(leer().tablero), ["2025", "2027"]);
    const selector = pantalla().querySelector("#tablero-otro");
    selector.value = "2025";
    selector.dispatchEvent(new Event("change"));
    await asentar();
    assert.deepEqual([seVe("Viajar"), seVe("solo se miran"), pantalla().querySelector("#deseos")], [1, 1, null]);
    assert.equal(pantalla().querySelector(".collage").querySelectorAll("button").length, 0);
  } finally {
    mock.timers.reset();
  }
});
