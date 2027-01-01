// Dos dispositivos de la misma persona, con la librería de verdad y el servidor de mentira.
import assert from "node:assert/strict";
import { test } from "node:test";
import { crearDatosVacios } from "../js/datos/almacen.js";
import { crearDatosDemo } from "../js/datos/demo.js";
import { aFilas, COLUMNAS, diferencias, TABLAS } from "../js/datos/filas.js";
import { comprobarSubida } from "../js/datos/sincronizar.js";
import { sumarDias } from "../js/plan/fechas.js";
import { CLAVE, CORREO, crearDispositivo, crearPareja } from "./ayudas/dispositivo.js";
import { crearServidor } from "./ayudas/servidor.js";

const HOY = "2027-01-05";
const AYER = "2027-01-04";
const tarea = (id, mas = {}) => ({ id, titulo: id, minutos: 60, fecha: HOY, objetivoId: null, modo: "", exigente: false, hecha: false, ...mas });
const conTareas = (datos) => datos.tareas.push(tarea("uno"), tarea("dos"), tarea("tres"));
const titulos = ({ datos }) => datos().tareas.map(({ titulo }) => titulo);
const escrituras = (servidor) => servidor.pedidas.filter((una) => /^(POST|PATCH|DELETE) (?!token)/.test(una));
/** Los dos dicen lo mismo y ya no hay nada que subir. */
async function iguales({ servidor, movil, ordenador }) {
  assert.deepEqual(diferencias(aFilas(movil.datos()), aFilas(ordenador.datos())).filter(({ crear, cambiar, borrar }) => crear.length + cambiar.length + borrar.length), []);
  servidor.pedidas.length = 0;
  for (const uno of [movil, ordenador]) assert.equal((await uno.sincronizar()).haCambiado, false);
  assert.deepEqual(escrituras(servidor), []);
}

test("lo que se sube llega igual al otro dispositivo, con todo", async () => {
  const pareja = await crearPareja((datos) => Object.assign(datos, crearDatosDemo()));
  assert.ok(pareja.ordenador.datos().tareas.length > 0);
  assert.ok(await comprobarSubida(pareja.movil));
  await iguales(pareja);
});

test("un cambio sube solo su fila y solo los campos que cambian", async () => {
  const { servidor, movil } = await crearPareja(conTareas);
  servidor.pedidas.length = 0;
  let enviado;
  const { fetch } = servidor;
  servidor.fetch = (url, opciones) => {
    if (opciones.method === "PATCH") enviado = JSON.parse(opciones.body);
    return fetch(url, opciones);
  };
  movil.cambiar((datos) => (datos.tareas[0].titulo = "nuevo"));
  await movil.sincronizar();
  assert.deepEqual(escrituras(servidor), ["PATCH tareas"]);
  assert.deepEqual(enviado, { titulo: "nuevo" });
});

test("los cambios en cosas distintas y en campos distintos de la misma se juntan", async () => {
  const pareja = await crearPareja(conTareas);
  const { movil, ordenador, acordar } = pareja;
  movil.cambiar((datos) => {
    datos.tareas[0].titulo = "uno, cambiada";
    datos.tareas.push(tarea("del-movil"));
  });
  ordenador.cambiar((datos) => {
    datos.tareas[0].minutos = 15;
    datos.tareas[1].titulo = "dos, cambiada";
    datos.tareas.push(tarea("del-ordenador"));
  });
  await acordar();
  assert.deepEqual(titulos(movil).sort(), ["del-movil", "del-ordenador", "dos, cambiada", "tres", "uno, cambiada"]);
  assert.equal(movil.datos().tareas.find(({ id }) => id === "uno").minutos, 15);
  await iguales(pareja);
});

test("en el mismo campo gana el último que se sincroniza", async () => {
  const pareja = await crearPareja(conTareas);
  const { movil, ordenador, acordar } = pareja;
  movil.cambiar((datos) => (datos.tareas[0].titulo = "móvil"));
  ordenador.cambiar((datos) => (datos.tareas[0].titulo = "ordenador"));
  await acordar(ordenador, movil);
  assert.equal(titulos(ordenador)[0], "móvil");
  await iguales(pareja);
});

test("si uno borra y el otro edita, se conserva lo editado; si no, lo borrado se borra en los dos", async () => {
  for (const orden of [["movil", "ordenador"], ["ordenador", "movil"]]) {
    const pareja = await crearPareja(conTareas);
    const { movil, ordenador, acordar } = pareja;
    movil.cambiar((datos) => (datos.tareas = [datos.tareas[2]])); // Borra «uno» y «dos».
    ordenador.cambiar((datos) => (datos.tareas[0].titulo = "editada"));
    await acordar(...orden.map((nombre) => pareja[nombre]));
    assert.deepEqual(titulos(movil).sort(), ["editada", "tres"]);
    await iguales(pareja);
  }
});

test("mover algo de sitio no hace volver lo borrado, y el orden llega al otro", async () => {
  const pareja = await crearPareja(conTareas);
  const { movil, ordenador, acordar } = pareja;
  movil.cambiar((datos) => datos.tareas.splice(1, 1));
  ordenador.cambiar((datos) => datos.tareas.reverse());
  await acordar();
  assert.deepEqual(titulos(movil), ["tres", "uno"]);
  await iguales(pareja);
});

test("los ticks de un día se juntan uno a uno, y desmarcar también cuenta", async () => {
  const actividad = (clave, hecha = false) => ({ clave, modulo: "deporte", titulo: clave, minutos: 30, hecha });
  const rutina = (clave, hora = null) => ({ clave, modulo: "skincare", titulo: clave, detalle: "", momento: "manana", hora });
  const pareja = await crearPareja((datos) => {
    datos.preferencias.modulos = ["plan", "deporte", "skincare", "agua"];
    datos.actividades[HOY] = [actividad("deporte:a"), actividad("deporte:b"), actividad("deporte:c", true)];
    datos.rutinas[HOY] = [rutina("skincare:a:manana"), rutina("skincare:b:manana")];
    datos.agua = { objetivo: 4, dias: { [HOY]: [true, false, false, false] } };
  });
  const { movil, ordenador, acordar } = pareja;
  movil.cambiar((datos) => {
    datos.actividades[HOY][0].hecha = true;
    datos.actividades[HOY][2].hecha = false;
    datos.rutinas[HOY][0].hora = "08:00";
    datos.agua.dias[HOY][0] = false;
  });
  ordenador.cambiar((datos) => {
    datos.actividades[HOY][1].hecha = true;
    datos.rutinas[HOY][1].hora = "09:00";
    datos.agua.dias[HOY][2] = true;
  });
  await acordar();
  const datos = movil.datos();
  assert.deepEqual(datos.actividades[HOY].map(({ hecha }) => hecha), [true, true, false]);
  assert.deepEqual(datos.rutinas[HOY].map(({ hora }) => hora), ["08:00", "09:00"]);
  assert.deepEqual(datos.agua.dias[HOY], [false, false, true, false]);
  await iguales(pareja);
});

test("los dos empiezan el mismo día por su cuenta: no se pierde ningún tick", async () => {
  const pareja = await crearPareja((datos) => {
    datos.preferencias.modulos = ["plan", "agua", "suplementos"];
    datos.agua.objetivo = 3;
    datos.suplementos.push({ id: "s", nombre: "Ejemplo", dias: [1, 2, 3, 4, 5, 6, 7], tomas: [{ id: "1", momento: "manana", hora: null }, { id: "2", momento: "noche", hora: null }], nota: "", reponer: true, quedan: 50, antelacion: "7" });
  });
  const { movil, ordenador, acordar } = pareja;
  for (const uno of [movil, ordenador]) await uno.almacen.cargarDia();
  await movil.almacen.marcarVaso(HOY, 0, true);
  await movil.almacen.marcarRutinas(HOY, ["suplementos:s:1"], true);
  await ordenador.almacen.marcarVaso(HOY, 2, true);
  await ordenador.almacen.marcarRutinas(HOY, ["suplementos:s:2"], true);
  await acordar();
  const datos = movil.datos();
  assert.deepEqual(datos.agua.dias[HOY], [true, false, true]);
  assert.ok(datos.rutinas[HOY].every(({ hora }) => hora));
  assert.equal(datos.suplementos[0].quedan, 48); // Se restan las tomas de los dos.
  await iguales(pareja);
});

test("los módulos encendidos en cada uno se juntan", async () => {
  const pareja = await crearPareja((datos) => (datos.preferencias.modulos = ["plan", "agua"]));
  await pareja.movil.almacen.activarModulo("libros", true);
  await pareja.ordenador.almacen.activarModulo("compra", true);
  await pareja.ordenador.almacen.activarModulo("agua", false);
  await pareja.acordar();
  assert.deepEqual(new Set(pareja.movil.datos().preferencias.modulos), new Set(["plan", "libros", "compra"]));
  await iguales(pareja);
});

test("cambio de día en los dos a la vez: la tarea atrasada no se duplica", async () => {
  const preparar = (datos) => {
    datos.resultados.desde = AYER;
    datos.tareas.push(tarea("larga", { minutos: 400, fecha: AYER }), tarea("corta", { fecha: AYER }));
  };
  const pareja = await crearPareja(preparar);
  for (const uno of [pareja.movil, pareja.ordenador]) await uno.almacen.cargarDia();
  const suyas = pareja.movil.datos().tareas;
  assert.ok(suyas.length > 2, "la larga se parte");
  await pareja.acordar();
  assert.deepEqual(pareja.ordenador.datos().tareas, suyas);
  await iguales(pareja);
});

test("los dos parten la misma tarea de forma distinta, o en días distintos: suma lo mismo que antes", async () => {
  for (const [otroDia, masHoras] of [[HOY, 120], ["2027-01-06", 0], ["2027-01-06", 120]]) {
    const pareja = await crearPareja((datos) => {
      datos.resultados.desde = AYER;
      datos.tareas.push(tarea("larga", { minutos: 480, fecha: AYER }));
    });
    const { movil, ordenador, acordar } = pareja;
    ordenador.dia = otroDia;
    if (masHoras) ordenador.cambiar((datos) => (datos.preferencias.maximoDiario = masHoras));
    for (const uno of [movil, ordenador]) await uno.almacen.cargarDia();
    await acordar();
    const total = movil.datos().tareas.reduce((suma, { minutos }) => suma + minutos, 0);
    assert.equal(total, 480, `${otroDia} con ${masHoras}`);
    await iguales(pareja);
  }
});

test("una tarea hecha sin conexión sigue hecha en su día, aunque el otro ya la haya movido", async () => {
  for (const orden of [["movil", "ordenador"], ["ordenador", "movil"]]) {
    const pareja = await crearPareja((datos) => {
      datos.resultados.desde = AYER;
      datos.tareas.push(tarea("larga", { minutos: 480, fecha: AYER }));
    }, AYER);
    const { movil, ordenador } = pareja;
    await movil.almacen.marcarTarea("larga", true);
    ordenador.dia = HOY;
    await ordenador.almacen.cargarDia();
    await pareja.acordar(...orden.map((nombre) => pareja[nombre]));
    const { tareas } = ordenador.datos();
    assert.deepEqual(tareas.map(({ fecha, minutos, hecha }) => ({ fecha, minutos, hecha })), [{ fecha: AYER, minutos: 480, hecha: true }]);
    await iguales(pareja);
  }
});

test("marcar la primera parte de una tarea ya partida no borra las demás", async () => {
  const pareja = await crearPareja((datos) => {
    datos.resultados.desde = AYER;
    datos.tareas.push(tarea("larga", { minutos: 480, fecha: AYER }));
  });
  const { movil, ordenador, acordar } = pareja;
  await movil.almacen.cargarDia();
  await acordar();
  await ordenador.almacen.marcarTarea("larga", true);
  movil.cambiar((datos) => (datos.tareas[0].titulo = "otro nombre"));
  await acordar();
  assert.deepEqual(movil.datos().tareas.map(({ minutos, hecha }) => [minutos, hecha]), [[240, true], [240, false]]);
  await iguales(pareja);
});

test("el aviso de reponer sale una sola vez, también si cada uno lo crea un día", async () => {
  for (const otroDia of [HOY, "2027-01-07"]) {
    const pareja = await crearPareja((datos) => {
      datos.preferencias.modulos = ["plan", "suplementos", "renovaciones"];
      datos.suplementos.push({ id: "s", nombre: "Ejemplo", dias: [1, 2, 3, 4, 5, 6, 7], tomas: [{ id: "1", momento: "manana", hora: null }], nota: "", reponer: true, quedan: 4, antelacion: "7" });
    });
    pareja.ordenador.dia = otroDia;
    for (const uno of [pareja.movil, pareja.ordenador]) await uno.almacen.cargarDia();
    await pareja.acordar();
    assert.equal(pareja.movil.datos().renovaciones.length, 1, otroDia);
    await iguales(pareja);
  }
});

test("el día se vuelve a medir con lo marcado en los dos", async () => {
  const pareja = await crearPareja((datos) => {
    datos.preferencias.modulos = ["plan", "agua"];
    datos.resultados.desde = AYER;
    datos.agua = { objetivo: 4, dias: { [AYER]: [false, false, false, false] } };
  }, AYER);
  const { movil, ordenador, acordar } = pareja;
  await movil.almacen.marcarVaso(AYER, 0, true);
  await ordenador.almacen.marcarVaso(AYER, 1, true);
  for (const uno of [movil, ordenador]) {
    uno.dia = HOY;
    await uno.almacen.cargarDia();
  }
  await acordar();
  assert.deepEqual(movil.datos().resultados.dias[AYER], [{ modulo: "agua", hecho: 2, previsto: 4 }]);
  await iguales(pareja);
});

test("sin conexión se sigue usando, y al volver se sube todo", async () => {
  const pareja = await crearPareja(conTareas);
  const { servidor, movil, acordar } = pareja;
  servidor.conectado = false;
  await movil.almacen.guardar("tareas", tarea("", { id: undefined, titulo: "sin conexión" }));
  await assert.rejects(movil.sincronizar(), { tipo: "conexion" });
  assert.equal(movil.pendientes(), 1);
  servidor.conectado = true;
  await acordar();
  assert.ok(titulos(pareja.ordenador).includes("sin conexión"));
  assert.equal(movil.pendientes(), 0);
  await iguales(pareja);
});

test("un corte en cualquier momento de la subida se puede repetir sin duplicar ni perder", async () => {
  const datos = crearDatosDemo();
  for (const cuando of ["antes", "despues"]) {
    for (let corte = 1; corte <= 12; corte += 1) {
      const servidor = crearServidor();
      servidor.alta(CORREO, CLAVE);
      const movil = await crearDispositivo(servidor, { datos });
      const antes = movil.datos();
      let subidas = 0;
      servidor.cortar = (peticion) => (peticion.startsWith("POST ") && !peticion.includes("token") && (subidas += 1) === corte ? cuando : null);
      await assert.rejects(movil.sincronizar(), { tipo: "conexion" });
      servidor.cortar = () => null;
      await movil.sincronizar();
      assert.deepEqual(movil.datos(), antes);
      assert.ok(await comprobarSubida(movil), `${cuando} ${corte}`);
    }
  }
});

test("dos dispositivos que se sincronizan a la vez no se pisan", async () => {
  const pareja = await crearPareja(conTareas);
  const { movil, ordenador, acordar } = pareja;
  for (let vez = 0; vez < 5; vez += 1) {
    movil.cambiar((datos) => {
      datos.tareas[0].titulo = `móvil ${vez}`;
      datos.tareas.push(tarea(`m${vez}`));
    });
    ordenador.cambiar((datos) => {
      datos.tareas[0].minutos = 10 + vez;
      datos.tareas.push(tarea(`o${vez}`));
    });
    await Promise.all([movil.sincronizar(), ordenador.sincronizar()]);
    await acordar();
    const [primera] = ordenador.datos().tareas;
    assert.deepEqual([primera.titulo, primera.minutos], [`móvil ${vez}`, 10 + vez]);
  }
  assert.equal(movil.datos().tareas.length, 13);
  await iguales(pareja);
});

test("lo que se cambia mientras se sincroniza no se pierde", async () => {
  const pareja = await crearPareja(conTareas);
  const { servidor, movil, ordenador, acordar } = pareja;
  ordenador.cambiar((datos) => (datos.tareas[1].titulo = "dos, del ordenador"));
  await ordenador.sincronizar();
  movil.cambiar((datos) => (datos.tareas[0].titulo = "antes"));
  let veces = 0;
  servidor.cortar = () => {
    movil.cambiar((datos) => (datos.tareas[2].titulo = `durante ${(veces += 1)}`));
    return null;
  };
  await movil.sincronizar();
  servidor.cortar = () => null;
  assert.equal(titulos(movil)[2], `durante ${veces}`);
  await acordar();
  assert.deepEqual(titulos(ordenador), ["antes", "dos, del ordenador", `durante ${veces}`]);
  await iguales(pareja);
});

test("más de 1000 filas suben y bajan enteras, y luego solo lo que cambia", async () => {
  const pareja = await crearPareja((datos) => {
    for (let n = 0; n < 2300; n += 1) datos.tareas.push(tarea(`t${n}`));
    for (let n = 1; n <= 1200; n += 1) datos.energia[sumarDias(HOY, -n)] = 3;
  });
  const { servidor, movil, ordenador } = pareja;
  assert.equal(ordenador.datos().tareas.length, 2300);
  assert.equal(Object.keys(ordenador.datos().energia).length, 1200);
  assert.deepEqual(ordenador.datos().tareas, movil.datos().tareas);
  movil.cambiar((datos) => datos.tareas.splice(1500, 1));
  servidor.pedidas.length = 0;
  await movil.sincronizar();
  assert.deepEqual(escrituras(servidor), ["DELETE tareas"]);
  await ordenador.sincronizar();
  assert.equal(ordenador.datos().tareas.length, 2299);
});

test("si los datos de la nube son de una app más nueva, no se escribe nada", async () => {
  const { servidor, movil } = await crearPareja(conTareas);
  Object.assign(servidor.datos.perfiles[0], { version_datos: 99, updated_at: "2027-02-01T00:00:00+00:00" });
  movil.cambiar((datos) => (datos.tareas[0].titulo = "pendiente"));
  const antes = movil.datos();
  servidor.pedidas.length = 0;
  await assert.rejects(movil.sincronizar(), { tipo: "antigua" });
  assert.deepEqual(escrituras(servidor), []);
  assert.deepEqual(movil.datos(), antes);
});

test("unos datos no válidos en la nube no entran", async () => {
  const { servidor, movil } = await crearPareja(conTareas);
  const antes = movil.datos();
  for (const estropear of [{ titulo: "x".repeat(500) }, { fecha: "ayer" }, { minutos: -1 }]) {
    const fila = servidor.datos.tareas[0];
    const buena = { ...fila };
    Object.assign(fila, estropear, { updated_at: `2027-02-01T00:00:00+00:00` });
    await assert.rejects(movil.sincronizar(), { tipo: "otro" });
    assert.deepEqual(movil.datos(), antes);
    Object.assign(fila, buena);
  }
});

test("una nube que aparece vacía no borra lo de aquí: se vuelve a subir", async () => {
  const { servidor, movil } = await crearPareja(conTareas);
  const antes = movil.datos();
  for (const tabla of TABLAS) servidor.datos[tabla] = [];
  await movil.sincronizar();
  assert.deepEqual(movil.datos(), antes);
  assert.equal(servidor.datos.tareas.length, 3);
});

test("borrar un objetivo deja sus tareas sin objetivo en los dos", async () => {
  const objetivo = { id: "obj", titulo: "Ejemplo", periodo: "anual", fechaLimite: "2027-12-01", minutos: 600, minutosSemana: 0, prioridad: "media", exigente: false };
  const pareja = await crearPareja((datos) => {
    datos.objetivos.push(objetivo);
    conTareas(datos);
  });
  const { movil, ordenador, acordar } = pareja;
  await movil.almacen.borrar("objetivos", "obj");
  ordenador.cambiar((datos) => (datos.tareas[0].objetivoId = "obj"));
  await acordar();
  assert.equal(ordenador.datos().tareas[0].objetivoId, null);
  assert.equal(ordenador.datos().objetivos.length, 0);
  await iguales(pareja);
});

test("todas las columnas que se suben están en las filas de la demo", async () => {
  const { servidor } = await crearPareja((datos) => Object.assign(datos, crearDatosDemo()));
  for (const tabla of TABLAS) for (const fila of servidor.datos[tabla]) assert.deepEqual(Object.keys(fila).filter((columna) => !["user_id", "updated_at"].includes(columna)).sort(), [...COLUMNAS[tabla]].sort(), tabla);
  assert.equal(crearDatosVacios().tareas.length, 0);
});
