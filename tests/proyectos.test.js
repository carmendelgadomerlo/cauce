import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { leerCopia } from "../js/datos/copia.js";
import { crearPersistenciaMemoria } from "../js/datos/demo.js";

const PROYECTO = { nombre: "Huerto", estado: "en-marcha", siguiente: "Medir", minutos: 600 };
const OBJETIVO = {
  titulo: "Huerto", periodo: "mensual", fechaLimite: "2027-01-15", minutos: 600, minutosSemana: 0, prioridad: "media", exigente: false,
};

async function preparar(objetivo = OBJETIVO) {
  const reloj = { ahora: new Date(2027, 0, 6, 10) }; // miércoles
  const almacen = crearAlmacen(crearPersistenciaMemoria(crearDatosVacios()), () => reloj.ahora);
  await almacen.activarModulo("proyectos", true);
  const id = await almacen.guardar("proyectos", PROYECTO);
  const objetivoId = await almacen.convertirProyecto(id, objetivo);
  const leerProyecto = async () => (await almacen.listar("proyectos"))[0];
  const cambiarEstado = async (estado) => almacen.guardar("proyectos", { ...(await leerProyecto()), estado });
  return { almacen, reloj, id, objetivoId, leerProyecto, cambiarEstado };
}

test("convertir crea el objetivo, reparte sus horas y conserva el proyecto", async () => {
  const { almacen, objetivoId, leerProyecto } = await preparar();
  const objetivo = await almacen.cargarObjetivo(objetivoId);
  assert.deepEqual([objetivo.dias.length, objetivo.falta, objetivo.proyecto.nombre], [10, 0, "Huerto"]);
  const { actividades, modulos } = await almacen.cargarDia();
  assert.deepEqual([actividades[0].objetivoId, modulos.has("vision")], [objetivoId, true]);
  assert.deepEqual(await leerProyecto(), { ...PROYECTO, id: (await leerProyecto()).id, objetivoId });
});

test("no se convierte dos veces ni con datos no válidos", async () => {
  const { almacen, id } = await preparar();
  await assert.rejects(almacen.convertirProyecto(id, OBJETIVO));
  const otro = await almacen.guardar("proyectos", { ...PROYECTO, nombre: "Otro" });
  await assert.rejects(almacen.convertirProyecto(otro, { ...OBJETIVO, fechaLimite: "" }));
  assert.equal((await almacen.cargarObjetivos()).length, 1);
  assert.equal((await almacen.listar("proyectos"))[1].objetivoId, undefined);
});

test("en pausa o terminado no reparte; en marcha, vuelve entre los días que quedan", async () => {
  const { almacen, reloj, objetivoId, leerProyecto, cambiarEstado } = await preparar();
  for (const estado of ["en-pausa", "terminado"]) {
    await cambiarEstado(estado);
    assert.equal((await leerProyecto()).objetivoId, objetivoId); // Editar no rompe el enlace.
    const { dias, falta, parado, opciones } = await almacen.cargarObjetivo(objetivoId);
    assert.deepEqual([dias.length, falta, parado, opciones.length], [0, 0, true, 0]);
    assert.equal((await almacen.cargarDia()).actividades.length, 0);
  }
  reloj.ahora = new Date(2027, 0, 11, 10);
  await cambiarEstado("en-marcha");
  const { dias } = await almacen.cargarObjetivo(objetivoId);
  assert.deepEqual(dias.map(({ minutos }) => minutos), [120, 120, 120, 120, 120]);
});

test("con horas por semana, al reanudar solo pide los días que quedan de esa semana", async () => {
  const { almacen, reloj, objetivoId, cambiarEstado } = await preparar({ ...OBJETIVO, fechaLimite: "2027-03-31", minutos: 0, minutosSemana: 420 });
  await cambiarEstado("en-pausa");
  reloj.ahora = new Date(2027, 0, 16, 10); // sábado
  await cambiarEstado("en-marcha");
  assert.equal((await almacen.cargarObjetivo(objetivoId)).semana.minutos, 120);
});

test("lo ya hecho se conserva al poner en pausa", async () => {
  const { almacen, objetivoId, cambiarEstado } = await preparar();
  const { fecha, actividades } = await almacen.cargarDia();
  await almacen.marcarActividad(fecha, actividades[0].clave, true);
  await cambiarEstado("en-pausa");
  assert.equal((await almacen.cargarDia()).actividades[0].hecha, true);
  assert.equal((await almacen.cargarObjetivo(objetivoId)).hechos, 60);
});

test("borrar el objetivo deja el proyecto listo para convertirlo otra vez", async () => {
  const { almacen, id, objetivoId, leerProyecto } = await preparar({ ...OBJETIVO, minutos: 900 });
  await almacen.borrar("objetivos", objetivoId);
  const { objetivoId: enlace, minutos } = await leerProyecto();
  assert.deepEqual([enlace, minutos], [null, 900]);
  await almacen.convertirProyecto(id, OBJETIVO);
  assert.equal((await almacen.cargarObjetivos()).length, 1);
});

test("borrar el proyecto deja el objetivo", async () => {
  const { almacen, id, objetivoId } = await preparar();
  await almacen.borrar("proyectos", id);
  const { proyecto, dias } = await almacen.cargarObjetivo(objetivoId);
  assert.deepEqual([proyecto, dias.length], [null, 10]);
});

test("la copia conserva el enlace, salvo si el objetivo no está", async () => {
  const { almacen, objetivoId } = await preparar();
  const datos = JSON.parse(await almacen.exportar());
  const leer = () => leerCopia(JSON.stringify(datos), crearDatosVacios()).proyectos[0].objetivoId;
  assert.equal(leer(), objetivoId);
  datos.objetivos = [];
  assert.equal(leer(), null);
});

test("deporte y lectura sin hacer no se acumulan al día siguiente", async () => {
  const { almacen, reloj } = await preparar();
  await almacen.activarModulo("deporte", true);
  await almacen.activarModulo("libros", true);
  await almacen.guardar("deporte", { tipo: "yoga", nota: "", dias: [3, 4], minutos: 60 });
  await almacen.guardar("libros", { titulo: "Libro", estado: "leyendo", paginas: 10 });
  const resumir = async () => (await almacen.cargarDia()).actividades.filter((una) => !una.objetivoId).map((una) => [una.minutos, una.paginas ?? 0]);
  assert.deepEqual(await resumir(), [[60, 0], [0, 10]]);
  reloj.ahora = new Date(2027, 0, 7, 10);
  assert.deepEqual(await resumir(), [[60, 0], [0, 10]]);
});
