import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearDatosDemo, crearPersistenciaMemoria } from "../js/datos/demo.js";
import { crearPersistenciaLocal } from "../js/datos/local.js";

// Miércoles 6 de enero de 2027. `reloj` permite avanzar de día dentro de una prueba.
function preparar(datos = crearDatosVacios()) {
  const reloj = { ahora: new Date(2027, 0, 6, 10) };
  const almacen = crearAlmacen(crearPersistenciaMemoria(datos), () => reloj.ahora);
  return { almacen, reloj };
}

function crearLocalStorageFalso() {
  const mapa = new Map();
  return { mapa, getItem: (clave) => mapa.get(clave) ?? null, setItem: (clave, valor) => mapa.set(clave, valor) };
}

const TAREA = { titulo: "Estudiar", minutos: 60, fecha: "2027-01-06", objetivoId: null };
const OBJETIVO = { titulo: "Curso", periodo: "anual", fechaLimite: "2027-06-01", minutos: 600, prioridad: "alta" };

test("los datos propios empiezan vacíos y solo con el plan diario", async () => {
  const { almacen } = preparar();
  const dia = await almacen.cargarDia();
  assert.deepEqual([...dia.modulos], ["plan"]);
  assert.equal(dia.tareas.length + dia.pendientes.length + dia.actividades.length, 0);
  assert.equal(await almacen.cargarEstadisticas(), null);
});

test("lo guardado en el navegador sigue ahí al volver a abrir", async () => {
  const guardado = crearLocalStorageFalso();
  await crearAlmacen(crearPersistenciaLocal(guardado)).guardar("proyectos", {
    nombre: "Huerto", estado: "idea", siguiente: "", minutos: 0,
  });
  const [proyecto] = await crearAlmacen(crearPersistenciaLocal(guardado)).listar("proyectos");
  assert.equal(proyecto.nombre, "Huerto");
  assert.match(proyecto.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test("la demo no toca los datos propios", async () => {
  const guardado = crearLocalStorageFalso();
  const propio = crearAlmacen(crearPersistenciaLocal(guardado));
  await propio.guardar("tareas", TAREA);
  const antes = guardado.mapa.get("cauce:datos");

  const demo = crearAlmacen(crearPersistenciaMemoria(crearDatosDemo()));
  await demo.cargarDia();
  await demo.guardar("tareas", { ...TAREA, titulo: "Tarea de la demo" });
  await demo.activarModulo("libros", false);

  assert.equal(guardado.mapa.get("cauce:datos"), antes);
  assert.equal(guardado.mapa.size, 1);
});

test("si lo guardado está dañado, avisa y no lo sobrescribe", async () => {
  const guardado = crearLocalStorageFalso();
  guardado.setItem("cauce:datos", "{roto");
  const almacen = crearAlmacen(crearPersistenciaLocal(guardado));
  await assert.rejects(almacen.cargarDia());
  await assert.rejects(almacen.guardar("tareas", TAREA));
  assert.equal(guardado.getItem("cauce:datos"), "{roto");
});

test("crear, editar, ordenar y borrar", async () => {
  const { almacen } = preparar();
  const a = await almacen.guardar("tareas", TAREA);
  const b = await almacen.guardar("tareas", { ...TAREA, titulo: "Leer" });
  await almacen.marcarTarea(a, true);
  await almacen.guardar("tareas", { ...TAREA, id: a, titulo: "Estudiar más" });
  await almacen.intercambiar("tareas", a, b);
  let tareas = await almacen.listar("tareas");
  assert.deepEqual(tareas.map((tarea) => [tarea.titulo, tarea.hecha]), [["Leer", false], ["Estudiar más", true]]);
  await almacen.borrar("tareas", b);
  tareas = await almacen.listar("tareas");
  assert.deepEqual(tareas.map((tarea) => tarea.id), [a]);
});

test("rechaza datos no válidos y no guarda nada", async () => {
  const { almacen } = preparar();
  for (const cambio of [{ titulo: "  " }, { modo: "otro" }, { minutos: -30 }, { minutos: 1.5 }, { fecha: "2027-02-30" }]) {
    await assert.rejects(almacen.guardar("tareas", { ...TAREA, ...cambio }));
  }
  await assert.rejects(almacen.guardar("deporte", { tipo: "yoga", nota: "", dias: [], minutos: 30 }));
  await assert.rejects(almacen.guardar("preferencias", {}));
  assert.equal((await almacen.listar("tareas")).length, 0);
});

test("borrar un objetivo conserva sus tareas, sin objetivo", async () => {
  const { almacen } = preparar();
  const objetivoId = await almacen.guardar("objetivos", OBJETIVO);
  const tareaId = await almacen.guardar("tareas", { ...TAREA, objetivoId });
  await almacen.marcarTarea(tareaId, true);
  assert.equal((await almacen.cargarObjetivo(objetivoId)).hechos, 60);
  await almacen.borrar("objetivos", objetivoId);
  assert.equal(await almacen.cargarObjetivo(objetivoId), null);
  assert.equal((await almacen.listar("tareas"))[0].objetivoId, null);
});

test("un objetivo no necesita horas totales: se cuentan las tareas marcadas", async () => {
  const { almacen } = preparar();
  const objetivoId = await almacen.guardar("objetivos", { ...OBJETIVO, minutos: 0 });
  const a = await almacen.guardar("tareas", { ...TAREA, objetivoId });
  await almacen.guardar("tareas", { ...TAREA, objetivoId, minutos: 30 });
  assert.equal((await almacen.cargarObjetivo(objetivoId)).hechos, 0);
  await almacen.marcarTarea(a, true);
  assert.equal((await almacen.cargarObjetivo(objetivoId)).hechos, 60);
  await almacen.marcarTarea(a, false);
  assert.equal((await almacen.cargarObjetivo(objetivoId)).hechos, 0);
});

test("Hoy muestra lo configurado solo si el módulo está activo y toca ese día", async () => {
  const { almacen, reloj } = preparar();
  await almacen.guardar("deporte", { tipo: "yoga", nota: "", dias: [3], minutos: 45 });
  assert.equal((await almacen.cargarDia()).actividades.length, 0);
  await almacen.activarModulo("deporte", true);
  assert.equal((await almacen.cargarDia()).actividades[0].titulo, "Yoga");
  await almacen.activarModulo("deporte", false);
  assert.equal((await almacen.cargarDia()).actividades.length, 0);
  assert.equal((await almacen.listar("deporte")).length, 1);
  await almacen.activarModulo("deporte", true);
  reloj.ahora = new Date(2027, 0, 7, 10);
  assert.equal((await almacen.cargarDia()).actividades.length, 0);
});

test("lo marcado se mantiene al recargar y al cambiar la configuración", async () => {
  const { almacen } = preparar();
  await almacen.activarModulo("deporte", true);
  const id = await almacen.guardar("deporte", { tipo: "yoga", nota: "", dias: [3], minutos: 45 });
  const { fecha, actividades } = await almacen.cargarDia();
  await almacen.marcarActividad(fecha, actividades[0].clave, true);
  await almacen.borrar("deporte", id);
  assert.deepEqual((await almacen.cargarDia()).actividades.map((una) => una.hecha), [true]);
});

test("una tarea atrasada sin recolocar queda pendiente y cuenta el día en que se hace", async () => {
  const { almacen, reloj } = preparar();
  const id = await almacen.guardar("tareas", TAREA);
  reloj.ahora = new Date(2027, 0, 9, 10);
  await almacen.cargarDia();
  await almacen.deshacerMovidas();
  let dia = await almacen.cargarDia();
  assert.equal(dia.tareas.length, 0);
  assert.equal(dia.pendientes[0].id, id);
  await almacen.marcarTarea(id, true);
  dia = await almacen.cargarDia();
  assert.equal(dia.pendientes.length, 0);
  assert.equal(dia.tareas[0].fecha, "2027-01-09");
});

test("Semana suma por objetivo, y lo demás aparte", async () => {
  const { almacen } = preparar();
  const objetivoId = await almacen.guardar("objetivos", OBJETIVO);
  await almacen.marcarTarea(await almacen.guardar("tareas", { ...TAREA, objetivoId }), true);
  await almacen.guardar("tareas", { ...TAREA, objetivoId, fecha: "2027-01-10" });
  await almacen.guardar("tareas", { ...TAREA, objetivoId, fecha: "2027-01-11" });
  await almacen.activarModulo("deporte", true);
  await almacen.guardar("deporte", { tipo: "correr", nota: "", dias: [3, 5], minutos: 30 });
  await almacen.cargarDia();
  const semana = await almacen.cargarSemana();
  assert.deepEqual(semana.objetivos, [{ id: objetivoId, titulo: "Curso", minutos: 120, hechos: 60 }]);
  assert.deepEqual(semana.sinObjetivo, { minutos: 60, hechos: 0 });
});

const horas = ({ fecha, minutos, hechos }) => ({ fecha, minutos, hechos });

test("Estadísticas no cuenta los días que faltan", async () => {
  const { almacen } = preparar();
  await almacen.marcarTarea(await almacen.guardar("tareas", TAREA), true);
  await almacen.guardar("tareas", { ...TAREA, fecha: "2027-01-08" });
  const { semana, mes, anio } = await almacen.cargarEstadisticas();
  assert.deepEqual(horas(semana.at(-1)), { fecha: "2027-01-06", minutos: 60, hechos: 60 });
  assert.deepEqual(horas(mes.at(-1)), { fecha: "2026-12-31", minutos: 60, hechos: 60 });
  assert.deepEqual(horas(anio.at(-1)), { fecha: "2027-01-01", minutos: 60, hechos: 60 });
  assert.equal(anio[0].fecha, "2026-02-01");
});

test("la copia contiene todos los datos", async () => {
  const { almacen } = preparar();
  await almacen.guardar("tareas", TAREA);
  const copia = JSON.parse(await almacen.exportar());
  assert.equal(copia.version, 4);
  assert.equal(copia.tareas[0].titulo, "Estudiar");
});

test("Semana y Estadísticas dan lo mismo sin haber abierto antes Hoy", async () => {
  const { almacen } = preparar();
  await almacen.activarModulo("deporte", true);
  await almacen.guardar("deporte", { tipo: "yoga", nota: "", dias: [3], minutos: 40 });
  assert.equal((await almacen.cargarEstadisticas()).semana.at(-1).minutos, 40);
  assert.equal((await almacen.cargarSemana()).sinObjetivo.minutos, 40);
  await almacen.cargarDia();
  assert.equal((await almacen.cargarEstadisticas()).semana.at(-1).minutos, 40);
});
