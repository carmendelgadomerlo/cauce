import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { leerCopia } from "../js/datos/copia.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";
import { aplicarOpcion, calcularOpciones } from "../js/plan/opciones.js";
import { recolocarAlDia } from "../js/plan/recolocacion.js";
import { repartir } from "../js/plan/reparto.js";

const HOY = "2027-01-06"; // miércoles
const dia = (numero) => `2027-01-${String(numero).padStart(2, "0")}`;

function crearDatos({ maximo = 120, objetivos = [], tareas = [] }) {
  return {
    ...crearDatosVacios(),
    preferencias: { ...crearDatosVacios().preferencias, maximoDiario: maximo, modulos: ["plan", "vision"] },
    objetivos: objetivos.map((objetivo, indice) => ({
      id: `o${indice + 1}`, titulo: `Objetivo ${indice + 1}`, periodo: "mensual", prioridad: "media",
      fechaLimite: dia(15), minutos: 0, minutosSemana: 0, ...objetivo,
    })),
    tareas: tareas.map((tarea, indice) => ({
      id: `t${indice + 1}`, titulo: `Tarea ${indice + 1}`, fecha: dia(5), minutos: 60, objetivoId: null, hecha: false, ...tarea,
    })),
  };
}
function mover(opciones) {
  const datos = crearDatos(opciones);
  let numero = 0;
  recolocarAlDia(datos, HOY, () => `nueva-${(numero += 1)}`);
  return datos;
}
const sitios = (datos) => datos.tareas.map((tarea) => [tarea.id, Number(tarea.fecha.slice(8)), tarea.minutos]);
function abrir(opciones) {
  const reloj = { ahora: new Date(2027, 0, 6, 10) };
  const almacen = crearAlmacen(crearPersistenciaMemoria(crearDatos(opciones)), () => reloj.ahora);
  return { almacen, reloj };
}

test("sin objetivo: va al primer día con hueco", () => {
  const datos = mover({ tareas: [{}, { fecha: HOY, minutos: 90 }, { fecha: dia(7), minutos: 30 }] });
  assert.deepEqual(sitios(datos)[0], ["t1", 7, 60]);
});

test("sin objetivo: solo mira 14 días", () => {
  const llenos = Array.from({ length: 14 }, (_, indice) => ({ fecha: dia(6 + indice), minutos: 120 }));
  assert.equal(mover({ tareas: [{}, ...llenos] }).tareas[0].fecha, dia(5));
  assert.equal(mover({ tareas: [{}, ...llenos.slice(0, 13)] }).tareas[0].fecha, dia(19));
});

test("con objetivo: se reparten entre los días que quedan, nunca después de la fecha límite", () => {
  const tareas = [1, 2, 3].map(() => ({ objetivoId: "o1" }));
  assert.deepEqual(sitios(mover({ objetivos: [{ fechaLimite: dia(7) }], tareas })), [["t1", 6, 60], ["t2", 7, 60], ["t3", 6, 60]]);
  const lleno = mover({ maximo: 60, objetivos: [{ fechaLimite: dia(7) }], tareas });
  assert.deepEqual(sitios(lleno)[2], ["t3", 5, 60]);
});

test("una tarea larga se parte en bloques de 30 minutos o más", () => {
  const datos = mover({ tareas: [{ minutos: 250 }] });
  assert.deepEqual(sitios(datos), [["t1", 6, 120], ["nueva-1", 7, 100], ["nueva-2", 8, 30]]);
  // Una corta no se parte aunque haya huecos pequeños.
  const corta = mover({ maximo: 30, tareas: [{ minutos: 45 }] });
  assert.equal(corta.tareas.length, 1);
  assert.equal(corta.tareas[0].fecha, dia(5));
});

test("orden: fecha límite, prioridad y antigüedad", () => {
  const objetivos = [{ prioridad: "baja" }, { prioridad: "alta" }, { fechaLimite: dia(8), prioridad: "baja" }];
  const tareas = [{}, { objetivoId: "o1" }, { objetivoId: "o2" }, { objetivoId: "o2", fecha: dia(4) }, { objetivoId: "o3" }];
  const { cambios } = mover({ objetivos, tareas }).recolocacion;
  assert.deepEqual(cambios.map(({ id }) => id), ["t5", "t4", "t3", "t2", "t1"]);
});

test("no quita sitio a un objetivo que va justo", () => {
  const objetivos = [{ minutos: 240, fechaLimite: dia(7) }];
  const datos = mover({ objetivos, tareas: [{}] });
  assert.equal(datos.tareas[0].fecha, dia(8));
  assert.equal(repartir(datos, HOY).falta.get("o1"), 0);
});

test("una tarea del objetivo ocupa parte de sus mismas horas", () => {
  const datos = mover({ objetivos: [{ minutos: 240, fechaLimite: dia(7) }], tareas: [{ objetivoId: "o1" }] });
  assert.equal(datos.tareas[0].fecha, HOY);
  assert.equal(repartir(datos, HOY).falta.get("o1"), 0);
});

test("recoloca una vez al día y cubre los días sin abrir", async () => {
  const { almacen, reloj } = abrir({ tareas: [{ fecha: HOY }, { fecha: dia(8) }, { fecha: dia(9), hecha: true }] });
  assert.equal((await almacen.cargarDia()).movidas.length, 0);
  reloj.ahora = new Date(2027, 0, 12, 9);
  const primera = await almacen.cargarDia();
  assert.deepEqual([primera.movidas.length, primera.tareas.length, primera.pendientes.length], [2, 2, 0]);
  assert.deepEqual(await almacen.cargarDia(), primera);
  assert.equal((await almacen.listar("tareas")).length, 2);
  reloj.ahora = new Date(2027, 0, 13, 9);
  assert.equal((await almacen.cargarDia()).movidas.length, 2);
});

test("deshacer devuelve cada tarea a su día, une las partidas y no repite ese día", async () => {
  const { almacen, reloj } = abrir({ tareas: [{ minutos: 200 }, {}] });
  const antes = await almacen.cargarDia();
  assert.equal(antes.movidas[0].partes.length, 2);
  await almacen.deshacerMovidas();
  const { pendientes, movidas, sinSitio } = await almacen.cargarDia();
  assert.deepEqual(pendientes.map(({ id, fecha, minutos }) => [id, fecha, minutos]), [["t1", dia(5), 200], ["t2", dia(5), 60]]);
  assert.deepEqual([movidas.length, sinSitio], [0, null]);
  await almacen.guardarMaximoDiario(300);
  assert.equal((await almacen.cargarDia()).pendientes.length, 2);
  reloj.ahora = new Date(2027, 0, 7, 9);
  assert.equal((await almacen.cargarDia()).pendientes.length, 0);
});

test("deshacer no toca lo que ya se ha hecho o cambiado", async () => {
  const { almacen } = abrir({ tareas: [{}, {}, { minutos: 30 }] });
  await almacen.cargarDia();
  await almacen.marcarTarea("t1", true);
  assert.equal((await almacen.cargarDia()).movidas.length, 2);
  await almacen.borrar("tareas", "t2");
  await almacen.deshacerMovidas();
  const { tareas, pendientes } = await almacen.cargarDia();
  assert.deepEqual(tareas.map(({ id, hecha }) => [id, hecha]), [["t1", true]]);
  assert.deepEqual(pendientes.map(({ id }) => id), ["t3"]);
});

test("si una tarea no cabe, dice con cuántas horas cabría y la mueve al subirlas", async () => {
  const llenos = Array.from({ length: 14 }, (_, indice) => ({ fecha: dia(6 + indice), minutos: 120 }));
  const { almacen } = abrir({ tareas: [{}, ...llenos] });
  assert.deepEqual((await almacen.cargarDia()).sinSitio, { maximo: 150 }); // Partida en dos bloques.
  await almacen.guardarMaximoDiario(150);
  const { pendientes, movidas } = await almacen.cargarDia();
  assert.deepEqual([pendientes.length, movidas[0].partes.length], [0, 2]);
});

test("opciones con números para un objetivo que no cabe", () => {
  // Faltan 10 h y caben 6 h: tres días de 2 h.
  const datos = crearDatos({ objetivos: [{ minutos: 600, fechaLimite: dia(8) }] });
  const opciones = calcularOpciones(datos, "o1", HOY);
  assert.deepEqual(
    opciones.map(({ tipo, despues }) => [tipo, despues]),
    [["maximo", 210], ["fecha", dia(10)], ["reducir", 360]],
  );
  for (const opcion of opciones) assert.equal(repartir(aplicarOpcion(datos, opcion), HOY).falta.get("o1"), 0);
  assert.equal(datos.objetivos[0].minutos, 600);
});

test("aflojar otro: dice cuál, el menos prioritario, y cuánto", () => {
  const objetivos = [
    { minutos: 240, fechaLimite: dia(8), prioridad: "alta" },
    { minutos: 120, fechaLimite: dia(7), prioridad: "media" },
    { minutos: 120, fechaLimite: dia(7), prioridad: "baja" },
  ];
  const opcion = calcularOpciones(crearDatos({ objetivos }), "o1", HOY).find(({ tipo }) => tipo === "aflojar");
  assert.equal(opcion, undefined); // Quitar 90 minutos a uno solo no basta: faltan 2 h.
  objetivos[0].minutos = 180;
  const { objetivoId, antes, despues } = calcularOpciones(crearDatos({ objetivos }), "o1", HOY).find(({ tipo }) => tipo === "aflojar");
  assert.deepEqual([objetivoId, antes, despues], ["o3", 120, 60]);
});

test("con horas por semana no propone mover la fecha", () => {
  const datos = crearDatos({ maximo: 60, objetivos: [{ minutosSemana: 600, semanalDesde: dia(4), fechaLimite: dia(31) }] });
  const opciones = calcularOpciones(datos, "o1", HOY);
  assert.deepEqual(opciones.map(({ tipo, despues }) => [tipo, despues]), [["maximo", 120], ["reducir", 300]]);
});

test("si llega a tiempo no hay opciones; si está vencido, propone otra fecha", () => {
  assert.deepEqual(calcularOpciones(crearDatos({ objetivos: [{ minutos: 60 }] }), "o1", HOY), []);
  const vencido = crearDatos({ objetivos: [{ minutos: 180, fechaLimite: dia(2) }] });
  assert.deepEqual(calcularOpciones(vencido, "o1", HOY).map(({ tipo, despues }) => [tipo, despues]), [["fecha", dia(7)]]);
});

test("la app no cambia nada hasta que se elige, y rechaza una opción que ya no sirve", async () => {
  const { almacen } = abrir({ objetivos: [{ minutos: 600, fechaLimite: dia(8) }] });
  const { opciones, falta } = await almacen.cargarObjetivo("o1");
  assert.equal(falta, 240);
  assert.equal((await almacen.cargarObjetivo("o1")).minutos, 600);
  assert.equal((await almacen.cargarDia()).noCaben[0].falta, 240);
  await almacen.elegirOpcion("o1", opciones[1]);
  const despues = await almacen.cargarObjetivo("o1");
  assert.deepEqual([despues.fechaLimite, despues.falta, despues.opciones.length], [dia(10), 0, 0]);
  await assert.rejects(almacen.elegirOpcion("o1", opciones[0]));
});

test("la copia recuerda que hoy ya se ha recolocado, sin el aviso", async () => {
  const { almacen } = abrir({ tareas: [{}] });
  await almacen.cargarDia();
  const texto = await almacen.exportar();
  assert.deepEqual(leerCopia(texto, crearDatosVacios()).recolocacion, { dia: HOY, deshecho: false, cambios: [] });
  assert.throws(() => leerCopia(texto.replace(`"dia": "${HOY}"`, '"dia": "ayer"'), crearDatosVacios()));
});

test("«Solo tareas completas»: pasa entera al primer día donde cabe, sin partirse", () => {
  const datos = crearDatos({ tareas: [{ minutos: 90 }, { fecha: HOY, minutos: 60 }] });
  datos.preferencias.cuandoNoDaTiempo = "completa";
  recolocarAlDia(datos, HOY, () => "nueva");
  assert.deepEqual(sitios(datos)[0], ["t1", 7, 90]);
  // Una tarea concreta puede ir al revés que la regla general.
  const mixta = crearDatos({ tareas: [{ minutos: 150, modo: "partir" }, { fecha: HOY, minutos: 60 }] });
  mixta.preferencias.cuandoNoDaTiempo = "completa";
  recolocarAlDia(mixta, HOY, () => "nueva");
  assert.deepEqual(sitios(mixta), [["t1", 6, 60], ["nueva", 7, 90], ["t2", 6, 60]]);
});

test("una tarea completa más larga que el máximo no se mueve y ofrece salidas", async () => {
  const opciones = { tareas: [{ minutos: 200, modo: "completa" }, { fecha: HOY, minutos: 30 }] };
  const { almacen } = abrir(opciones);
  const pendientes = async () => (await almacen.cargarDia()).pendientes;
  assert.deepEqual((await pendientes()).map(({ id, larga }) => [id, larga]), [["t1", true]]);
  await almacen.partirTarea("t1");
  assert.deepEqual(await pendientes(), []);

  const { almacen: otro, reloj } = abrir(opciones);
  await otro.cargarDia();
  assert.equal(await otro.ampliarHoy("t1"), 230);
  assert.deepEqual((await otro.cargarDia()).tareas.map(({ id }) => id).sort(), ["t1", "t2"]);
  assert.equal((await otro.cargarPreferencias()).maximoDiario, 120); // Solo cambia hoy.
  reloj.ahora = new Date(2027, 0, 7, 10);
  assert.equal((await otro.cargarDia()).pendientes.find(({ id }) => id === "t1").larga, true);
});

test("dejar a medias guarda lo hecho, pasa el resto a otro día y se deshace", async () => {
  const { almacen } = abrir({ tareas: [{ fecha: HOY, minutos: 60 }] });
  const { partes, deshacer } = await almacen.dejarAMedias("t1", 20);
  assert.deepEqual(partes.map(({ fecha, minutos }) => [fecha, minutos]), [[dia(7), 40]]);
  const [hecha, resto] = JSON.parse(await almacen.exportar()).tareas;
  assert.deepEqual([hecha.hecha, hecha.minutos, resto.hecha, resto.minutos, resto.fecha], [true, 20, false, 40, dia(7)]);
  await assert.rejects(almacen.dejarAMedias(resto.id, 40));
  await deshacer();
  assert.deepEqual(JSON.parse(await almacen.exportar()).tareas.map(({ id, minutos, hecha: si }) => [id, minutos, si]), [["t1", 60, false]]);
});

test("una tarea sin tiempo no suma horas, pasa a hoy si se queda atrás y se cuenta aparte", async () => {
  const { almacen } = abrir({ maximo: 60, tareas: [{ minutos: 0 }, { fecha: HOY, minutos: 60 }] });
  const { tareas } = await almacen.cargarDia();
  assert.deepEqual(tareas.map(({ id, minutos }) => [id, minutos]).sort(), [["t1", 0], ["t2", 60]]);
  await almacen.marcarTarea("t1", true);
  const { semana } = await almacen.cargarEstadisticas();
  assert.deepEqual([semana.at(-1).sinTiempo, semana.at(-1).minutos], [{ hechos: 1, previstos: 1 }, 60]);
});
