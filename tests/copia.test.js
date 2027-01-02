import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacen, crearDatosVacios } from "../js/datos/almacen.js";
import { crearDatosDemo, crearPersistenciaMemoria } from "../js/datos/demo.js";

const crear = (datos = crearDatosVacios()) => crearAlmacen(crearPersistenciaMemoria(datos));

test("restaurar una copia deja los datos como estaban", async () => {
  const datos = { ...crearDatosDemo(), recolocacion: { dia: null, deshecho: false, cambios: [] } };
  const texto = await crear(datos).exportar();
  const nuevo = crear();
  assert.deepEqual(await nuevo.revisarCopia(texto), { tareas: datos.tareas.length, objetivos: datos.objetivos.length, fotos: 0 });
  assert.equal((await nuevo.listar("objetivos")).length, 0, "revisar no guarda nada");
  await nuevo.restaurar(texto);
  assert.deepEqual(JSON.parse(await nuevo.exportar()), datos);
});

test("acepta copias anteriores al agua, los suplementos, el skincare y las citas", async () => {
  const { agua, suplementos, skincare, rutinas, citas, ...antigua } = crearDatosDemo();
  const nuevo = crear();
  await nuevo.restaurar(JSON.stringify(antigua));
  assert.equal((await nuevo.cargarAgua()).objetivo, null);
  assert.equal((await nuevo.listar("objetivos")).length, antigua.objetivos.length);
});

test("rechaza una copia no válida y conserva lo que había", async () => {
  const almacen = crear(crearDatosDemo());
  const antes = await almacen.exportar();
  const romper = (cambio) => {
    const datos = crearDatosDemo();
    cambio(datos);
    return JSON.stringify(datos);
  };
  const malas = [
    "", "{roto", "null", "[]", "{}",
    romper((datos) => (datos.version = 99)),
    romper((datos) => (datos.tareas = {})),
    romper((datos) => (datos.tareas[0].minutos = -5)),
    romper((datos) => (datos.tareas[1].id = datos.tareas[0].id)),
    romper((datos) => (datos.objetivos[0].id = "../<b>")),
    romper((datos) => (datos.energia = { ayer: 3 })),
    romper((datos) => (datos.agua.objetivo = 500)),
    romper((datos) => (datos.agua.dias["2027-01-01"] = ["sí"])),
    romper((datos) => (datos.actividades["2027-01-01"] = [null])),
    romper((datos) => (datos.preferencias = null)),
    romper((datos) => (datos.citas[0].hora = "24:00")),
    romper((datos) => (datos.suplementos[0].dias = [])),
    romper((datos) => (datos.suplementos[0].tomas = [])),
    romper((datos) => (datos.suplementos[0].tomas[0].hora = "9")),
    romper((datos) => (datos.suplementos[0].tomas = [datos.suplementos[0].tomas[0], datos.suplementos[0].tomas[0]])),
    romper((datos) => (datos.guardados[0].enlace = "javascript:alert(1)")),
    romper((datos) => (datos.compra[0].estado = "otro")),
    romper((datos) => (datos.cuentas[0].tipo = "otra")),
    romper((datos) => (datos.cuentas[2].aportado = 10.5)),
    romper((datos) => (datos.cuentas[0].cerrada = "ayer")),
    romper((datos) => (datos.saldos = [])),
    romper((datos) => (datos.saldos["2027-01-01"] = { diario: { saldo: -1, movimiento: 0 } })),
    romper((datos) => (datos.saldos["2027-01-01"] = { diario: { saldo: 1e11, movimiento: 0 } })),
    romper((datos) => (datos.saldos["2027-01-01"] = { diario: { saldo: 1, movimiento: null } })),
    romper((datos) => (datos.saldos["2027-02-31"] = {})),
    romper((datos) => (datos.dinero = { tarjeta: "sí" })),
    romper((datos) => (datos.tablero = { ayer: { semilla: 0, piezas: [] } })),
    romper((datos) => (Object.values(datos.tablero)[0].semilla = -1)),
    romper((datos) => (Object.values(datos.tablero)[0].piezas[0].etiqueta = "x".repeat(25))),
    romper((datos) => delete Object.values(datos.tablero)[0].piezas[0].etiqueta),
    romper((datos) => (Object.values(datos.tablero)[0].piezas.find(({ tipo }) => tipo === "texto").foto = "meta-casa")), // de fondo, solo láminas
    romper((datos) => (Object.values(datos.tablero)[0].piezas[0].foto = "../x")),
    romper((datos) => (Object.values(datos.tablero)[0].piezas = Array(13).fill(Object.values(datos.tablero)[0].piezas[0]))),
    romper((datos) => (datos.ampliados = { "2027-01-01": 5000 })),
    romper((datos) => (datos.preferencias.cuandoNoDaTiempo = "nunca")),
    romper((datos) => (datos.preferencias.novedades = ["agua"])),
    romper((datos) => (datos.proyectos[0].pasos = [{ texto: 3, fecha: "2027-01-01" }])),
    romper((datos) => (datos.rutinas["2027-01-01"] = [{ ...Object.values(datos.rutinas)[0][0], hora: "25:00" }])),
  ];
  for (const mala of malas) await assert.rejects(almacen.restaurar(mala), undefined, mala.slice(0, 40));
  assert.equal(await almacen.exportar(), antes);
});

test("descarta campos desconocidos y módulos que aún no existen", async () => {
  const datos = crearDatosVacios();
  datos.extra = "x";
  datos.preferencias.modulos = ["agua", "articulacion", "inventado"];
  const almacen = crear();
  await almacen.restaurar(JSON.stringify(datos));
  const resultado = JSON.parse(await almacen.exportar());
  assert.equal(resultado.extra, undefined);
  assert.deepEqual(resultado.preferencias.modulos, ["plan", "agua"]);
});
