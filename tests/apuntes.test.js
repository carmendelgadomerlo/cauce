import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";

async function preparar(...modulos) {
  const reloj = { ahora: new Date(2027, 0, 6, 10) }; // miércoles
  const almacen = crearAlmacen(crearPersistenciaMemoria(crearDatosVacios()), () => reloj.ahora);
  for (const modulo of modulos) await almacen.activarModulo(modulo, true);
  const horas = async () => (await almacen.cargarEstadisticas())?.semana.at(-1) ?? { hechos: 0, minutos: 0 };
  return { almacen, reloj, horas };
}
const YOGA = { tipo: "yoga", nota: "", dias: [3], minutos: 45 };
const LIBRO = { titulo: "El faro de papel", estado: "leyendo", paginas: 20, minutos: 30, paginaActual: 100, paginasTotales: 300 };
const OBJETIVO = { titulo: "Huerto", periodo: "mensual", fechaLimite: "2027-01-15", minutos: 600, minutosSemana: 0, prioridad: "media" };

test("apuntar deporte y marcarlo en Tu día no cuenta dos veces", async () => {
  const { almacen, horas } = await preparar("deporte");
  const id = await almacen.guardar("deporte", YOGA);
  const { fecha } = await almacen.cargarDia();
  const clave = `deporte:${id}`;

  await almacen.apuntar("deporte", id, 20);
  assert.deepEqual([(await horas()).hechos, (await horas()).minutos], [20, 45]);
  assert.equal((await almacen.cargarDia()).actividades[0].hecha, false);
  await almacen.marcarActividad(fecha, clave, true);
  assert.equal((await horas()).hechos, 45);
  await almacen.marcarActividad(fecha, clave, false);
  assert.equal((await horas()).hechos, 20, "lo apuntado a medias se conserva");

  await almacen.apuntar("deporte", id, 60);
  const { actividades } = await almacen.cargarDia();
  assert.deepEqual([actividades.length, actividades[0].hecha], [1, true]);
  assert.deepEqual([(await horas()).hechos, (await horas()).minutos], [60, 60]);
  await almacen.marcarActividad(fecha, clave, false);
  assert.equal((await horas()).hechos, 0);
});

test("deshacer un apunte lo deja como estaba, también si no estaba previsto", async () => {
  const { almacen, horas } = await preparar("deporte");
  const id = await almacen.guardar("deporte", { ...YOGA, dias: [1] }); // Hoy no toca.
  const deshacer = await almacen.apuntar("deporte", id, 30);
  assert.deepEqual([(await horas()).hechos, (await almacen.cargarDia()).actividades.length], [30, 1]);
  await deshacer();
  assert.equal((await almacen.cargarDia()).actividades.length, 0);
});

test("las páginas avanzan el libro una sola vez, se marque o se apunte", async () => {
  const { almacen, horas } = await preparar("libros");
  const id = await almacen.guardar("libros", LIBRO);
  const { fecha } = await almacen.cargarDia();
  const pagina = async () => (await almacen.listar("libros"))[0].paginaActual;

  const deshacer = await almacen.apuntar("libros", id, 10);
  assert.deepEqual([await pagina(), (await horas()).hechos], [110, 15]);
  await almacen.marcarActividad(fecha, `libros:${id}`, true);
  assert.deepEqual([await pagina(), (await horas()).hechos], [120, 30]);
  await almacen.apuntar("libros", id, 25);
  assert.equal(await pagina(), 125);
  await almacen.marcarActividad(fecha, `libros:${id}`, false);
  assert.equal(await pagina(), 100);
  await almacen.apuntar("libros", id, 250);
  assert.equal(await pagina(), 300, "no pasa del final");
  await almacen.apuntar("libros", id, 0);
  assert.equal(await pagina(), 100);
  await deshacer();
  assert.deepEqual([await pagina(), (await horas()).hechos], [100, 0]);
});

test("un libro sin páginas apuntadas no empieza a contarlas solo", async () => {
  const { almacen } = await preparar("libros");
  const id = await almacen.guardar("libros", { ...LIBRO, paginaActual: 0, paginasTotales: 0 });
  await almacen.cargarDia();
  await almacen.apuntar("libros", id, 20);
  assert.equal((await almacen.listar("libros"))[0].paginaActual, 0);
});

test("el tiempo de un proyecto suma una vez y sigue contando al convertirlo", async () => {
  const { almacen, horas } = await preparar("proyectos");
  const id = await almacen.guardar("proyectos", { nombre: "Huerto", estado: "en-marcha", siguiente: "", minutos: 600 });
  await almacen.apuntar("proyectos", id, 40);
  await almacen.apuntar("proyectos", id, 50); // Es el total del día, no se suma.
  assert.equal((await horas()).hechos, 50);
  assert.equal((await almacen.cargarDia()).apuntes.proyectos[0].hechosTotal, 50);

  const objetivoId = await almacen.convertirProyecto(id, OBJETIVO);
  assert.equal((await almacen.cargarObjetivo(objetivoId)).hechos, 50);
  await almacen.apuntar("proyectos", id, 60);
  assert.equal((await almacen.cargarObjetivo(objetivoId)).hechos, 60);
});

test("en un proyecto con objetivo, lo apuntado a medias llena su bloque de hoy", async () => {
  const { almacen, reloj } = await preparar("proyectos");
  const id = await almacen.guardar("proyectos", { nombre: "Huerto", estado: "en-marcha", siguiente: "", minutos: 600 });
  const objetivoId = await almacen.convertirProyecto(id, OBJETIVO);
  const sumar = ({ dias }) => dias.reduce((suma, dia) => suma + dia.minutos, 0);
  assert.equal(sumar(await almacen.cargarObjetivo(objetivoId)), 600);
  await almacen.apuntar("proyectos", id, 20);
  const { actividades } = await almacen.cargarDia();
  assert.deepEqual([actividades.length, actividades[0].minutos, actividades[0].apuntado], [1, 60, 20]);
  // Hoy sigue reservado entero: el resto de días no cambia.
  const conMedio = await almacen.cargarObjetivo(objetivoId);
  assert.deepEqual([conMedio.hechos, sumar(conMedio), conMedio.falta], [20, 540, 0]);
  // Mañana, los 40 minutos que faltaron vuelven a repartirse.
  reloj.ahora = new Date(2027, 0, 7, 10);
  const manana = await almacen.cargarObjetivo(objetivoId);
  assert.deepEqual([manana.hechos, sumar(manana)], [20, 580]);
});

test("no acepta cantidades raras ni elementos que no existen", async () => {
  const { almacen } = await preparar("deporte");
  const id = await almacen.guardar("deporte", YOGA);
  for (const total of [-1, 1.5, 2000, NaN, "20"]) await assert.rejects(almacen.apuntar("deporte", id, total));
  await assert.rejects(almacen.apuntar("deporte", "otro", 20));
  await assert.rejects(almacen.apuntar("tareas", id, 20));
});
