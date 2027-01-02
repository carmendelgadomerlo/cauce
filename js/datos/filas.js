// Pasa los datos de la app a filas, como las tablas de supabase/migrations/, y al revés. Sin DOM ni red.
// Unas «filas» son { tabla: Map(id → fila) }. Cada fila lleva las columnas de su tabla, sin las que pone el
// servidor (`user_id`, `created_at`, `updated_at`). La de `perfiles` es una sola y su id es «perfil».
import { COLECCIONES, limpiar } from "../modulos/colecciones.js";
import { VERSION } from "./migrar.js";
import { revisarDatos } from "./copia.js";

export const PERFIL = "perfil";
// Las que otras necesitan van delante: así se suben primero y se borran las últimas.
const PRIMERAS = ["objetivos", "citas", "cuentas"];
const LISTAS = [...PRIMERAS, ...Object.keys(COLECCIONES).filter((una) => !PRIMERAS.includes(una))];
export const TABLAS = ["perfiles", ...LISTAS, "tableros", "dias", "saldos"];
/** Las que pueden faltar en la nube si aún no se ha ejecutado su migración. Lo demás se sincroniza igual. */
export const TABLAS_NUEVAS = ["cuentas", "saldos"];

// Lo que guarda cada lista además de los campos de su formulario, y su valor cuando falta.
const EXTRAS = {
  tareas: { hecha: false },
  objetivos: { semanalDesde: null, conseguido: false },
  proyectos: { objetivoId: null, pasos: [] },
  citas: { hecha: false },
  cuentas: { cerrada: null },
  suplementos: { avisado: false },
  libros: { minutos: null, foto: null },
  guardados: { visitado: false, citaId: null },
  renovaciones: { dia: null, diaFin: null, hecha: false, historial: [], pospuesto: null, suplementoId: null },
};
/** Columnas que apuntan a otra tabla. */
const ENLACES = { tareas: { objetivoId: "objetivos" }, proyectos: { objetivoId: "objetivos" }, guardados: { citaId: "citas" } };

const aColumna = (campo) => campo.replace(/[A-Z]/g, (letra) => `_${letra.toLowerCase()}`);
const camposDe = (lista) => [...new Set([...COLECCIONES[lista].campos.map(({ id }) => id), ...Object.keys(EXTRAS[lista] ?? {})])];

const PREFERENCIAS = ["nombre", "maximoDiario", "modulos", "orden", "frases", "cuandoNoDaTiempo", "novedades", "figura"];
// Lo que la app recuerda de un día para otro, y si «Mi dinero» sale en Inicio, en la columna `estado`.
const ESTADO = ["frase", "montana", "aligerado", "recolocacion", "dinero"];
// Columnas de `dias` y dónde está cada una en los datos.
const DE_CADA_DIA = {
  energia: (datos) => datos.energia,
  animo: (datos) => datos.animo,
  ampliado: (datos) => datos.ampliados,
  vasos: (datos) => datos.agua.dias,
  actividades: (datos) => datos.actividades,
  rutinas: (datos) => datos.rutinas,
  resultado: (datos) => datos.resultados.dias,
};

export const COLUMNAS = {
  perfiles: ["id", "version_datos", ...PREFERENCIAS.map(aColumna), "agua_objetivo", "resultados_desde", "estado"],
  ...Object.fromEntries(LISTAS.map((lista) => [lista, ["id", "posicion", ...camposDe(lista).map(aColumna)]])),
  tableros: ["id", "semilla", "piezas"],
  dias: ["id", ...Object.keys(DE_CADA_DIA)],
  saldos: ["id", "cuenta_id", "dia", "saldo", "movimiento"],
};

export const crearFilas = () => Object.fromEntries(TABLAS.map((tabla) => [tabla, new Map()]));
export const contarFilas = (filas) => TABLAS.reduce((suma, tabla) => suma + filas[tabla].size, 0);

const SALTO = 1024; // Entre dos posiciones, para poder poner algo en medio sin tocar las demás.

/** Índices de la subsecuencia creciente más larga. Son los elementos que no hace falta mover. */
function crecientes(valores) {
  const finales = []; // finales[n]: índice donde acaba la mejor de largo n + 1.
  const anterior = [];
  valores.forEach((valor, indice) => {
    if (valor === undefined) return;
    let desde = 0;
    let hasta = finales.length;
    while (desde < hasta) {
      const medio = (desde + hasta) >> 1;
      if (valores[finales[medio]] < valor) desde = medio + 1;
      else hasta = medio;
    }
    anterior[indice] = finales[desde - 1];
    finales[desde] = indice;
  });
  const quedan = new Set();
  for (let indice = finales.at(-1); indice !== undefined; indice = anterior[indice]) quedan.add(indice);
  return quedan;
}

/** Posición de cada id, en orden. Cambia las menos posibles respecto a las conocidas. */
export function posiciones(ids, conocidas) {
  const antes = ids.map((id) => conocidas?.get(id)?.posicion);
  const quedan = crecientes(antes);
  const nuevas = ids.map((_, indice) => (quedan.has(indice) ? antes[indice] : undefined));
  for (let desde = 0; desde < ids.length; desde += 1) {
    if (nuevas[desde] !== undefined) continue;
    let hasta = desde;
    while (hasta < ids.length && nuevas[hasta] === undefined) hasta += 1;
    const cuantas = hasta - desde;
    const previa = desde ? nuevas[desde - 1] : undefined;
    const siguiente = nuevas[hasta];
    const paso = siguiente === undefined || previa === undefined ? SALTO : Math.floor((siguiente - previa) / (cuantas + 1));
    if (paso < 1) return ids.map((_, indice) => indice * SALTO); // No hay hueco: se numeran todas.
    const primera = previa === undefined ? (siguiente ?? SALTO * (cuantas + 1)) - SALTO * (cuantas + 1) : previa;
    for (let indice = desde; indice < hasta; indice += 1) nuevas[indice] = primera + paso * (indice - desde + 1);
    desde = hasta;
  }
  return nuevas;
}

/** Datos → filas. `conocidas`: otras filas de las que se conservan las posiciones. */
export function aFilas(datos, conocidas = null) {
  const filas = crearFilas();
  const perfil = { id: PERFIL, version_datos: VERSION };
  for (const campo of PREFERENCIAS) perfil[aColumna(campo)] = datos.preferencias[campo];
  perfil.agua_objetivo = datos.agua.objetivo;
  perfil.resultados_desde = datos.resultados.desde;
  perfil.estado = Object.fromEntries(ESTADO.map((campo) => [campo, datos[campo]]));
  filas.perfiles.set(PERFIL, perfil);

  for (const lista of LISTAS) {
    const ids = datos[lista].map(({ id }) => id);
    const sitios = posiciones(ids, conocidas?.[lista]);
    datos[lista].forEach((elemento, indice) => {
      const completo = { ...EXTRAS[lista], ...elemento, ...limpiar(lista, elemento) };
      for (const [campo, otra] of Object.entries(ENLACES[lista] ?? {})) {
        if (!datos[otra].some(({ id }) => id === completo[campo])) completo[campo] = null;
      }
      const fila = { id: elemento.id, posicion: sitios[indice] };
      for (const campo of camposDe(lista)) fila[aColumna(campo)] = completo[campo] ?? EXTRAS[lista]?.[campo] ?? null;
      filas[lista].set(elemento.id, fila);
    });
  }

  for (const [id, { semilla, piezas }] of Object.entries(datos.tablero)) filas.tableros.set(id, { id, semilla, piezas });

  const dias = new Set(Object.values(DE_CADA_DIA).flatMap((deDatos) => Object.keys(deDatos(datos))));
  for (const id of [...dias].sort()) {
    filas.dias.set(id, { id, ...Object.fromEntries(Object.entries(DE_CADA_DIA).map(([columna, deDatos]) => [columna, deDatos(datos)[id] ?? null])) });
  }

  const cuentas = new Set(datos.cuentas.map(({ id }) => id));
  for (const [dia, saldos] of Object.entries(datos.saldos)) {
    for (const [cuenta, { saldo, movimiento }] of Object.entries(saldos)) {
      const id = `${dia}_${cuenta}`;
      if (cuentas.has(cuenta)) filas.saldos.set(id, { id, cuenta_id: cuenta, dia, saldo, movimiento });
    }
  }
  return filas;
}

const sinNulos = (objeto) => Object.fromEntries(Object.entries(objeto).filter(([, valor]) => valor !== null && valor !== undefined));

/** Filas → datos, comprobados como una copia que se restaura. Lanza un error si algo no es válido. */
export function aDatos(filas, vacios) {
  const perfil = filas.perfiles.get(PERFIL);
  const datos = structuredClone(vacios);
  if (perfil) {
    datos.version = perfil.version_datos;
    for (const campo of PREFERENCIAS) datos.preferencias[campo] = perfil[aColumna(campo)];
    datos.agua.objetivo = perfil.agua_objetivo;
    datos.resultados.desde = perfil.resultados_desde;
    Object.assign(datos, sinNulos(Object.fromEntries(ESTADO.map((campo) => [campo, perfil.estado?.[campo]]))));
  }
  for (const lista of LISTAS) {
    datos[lista] = [...filas[lista].values()]
      .sort((una, otra) => una.posicion - otra.posicion || (una.id < otra.id ? -1 : 1))
      .map((fila) => ({ id: fila.id, ...Object.fromEntries(camposDe(lista).map((campo) => [campo, fila[aColumna(campo)]])) }));
  }
  datos.tablero = Object.fromEntries([...filas.tableros.values()].map(({ id, semilla, piezas }) => [id, { semilla, piezas }]));
  for (const fila of filas.dias.values()) {
    for (const [columna, deDatos] of Object.entries(DE_CADA_DIA)) if (fila[columna] !== null) deDatos(datos)[fila.id] = fila[columna];
  }
  for (const { cuenta_id: cuenta, dia, saldo, movimiento } of filas.saldos.values()) {
    datos.saldos[dia] = { ...datos.saldos[dia], [cuenta]: { saldo, movimiento } };
  }
  return revisarDatos(datos, vacios, { conAvisos: true });
}

/** Si dos valores son iguales. El orden de los campos de un objeto da igual: la base de datos los cambia. */
export function iguales(uno, otro) {
  if (Object.is(uno, otro)) return true;
  if (typeof uno !== "object" || typeof otro !== "object" || !uno || !otro || Array.isArray(uno) !== Array.isArray(otro)) return false;
  const claves = Object.keys(uno);
  return claves.length === Object.keys(otro).length && claves.every((clave) => Object.hasOwn(otro, clave) && iguales(uno[clave], otro[clave]));
}

/** Qué hay que hacer con `antes` para que quede como `despues`: [{ tabla, crear, cambiar, borrar }]. */
export function diferencias(antes, despues) {
  return TABLAS.map((tabla) => {
    const crear = [];
    const cambiar = [];
    for (const [id, fila] of despues[tabla]) {
      const previa = antes[tabla].get(id);
      if (!previa) crear.push(fila);
      else {
        const campos = Object.fromEntries(Object.entries(fila).filter(([columna, valor]) => !iguales(valor, previa[columna])));
        if (Object.keys(campos).length) cambiar.push({ id, campos });
      }
    }
    return { tabla, crear, cambiar, borrar: [...antes[tabla].keys()].filter((id) => !despues[tabla].has(id)) };
  });
}

export const contarDiferencias = (cambios) => cambios.reduce((suma, { crear, cambiar, borrar }) => suma + crear.length + cambiar.length + borrar.length, 0);

/** Para guardar unas filas como texto, y al revés. */
export const empaquetar = (filas) => Object.fromEntries(TABLAS.map((tabla) => [tabla, [...filas[tabla].values()]]));
export const desempaquetar = (listas) => Object.fromEntries(TABLAS.map((tabla) => [tabla, new Map((listas?.[tabla] ?? []).map((fila) => [fila.id, fila]))]));
