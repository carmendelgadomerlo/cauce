// Un dispositivo de prueba con su almacén, su base y su conexión al servidor de mentira.
import { crearAlmacen, crearDatosVacios } from "../../js/datos/almacen.js";
import { crearPersistenciaLocal } from "../../js/datos/local.js";
import { crearCuenta } from "../../js/datos/cuenta.js";
import { crearFotosMemoria } from "../../js/datos/fotos.js";
import { crearNube } from "../../js/datos/nube.js";
import { crearSesion } from "../../js/datos/sesion.js";
import { contarPendientes, crearBase, sincronizar } from "../../js/datos/sincronizar.js";
import { crearMemoria } from "./dom.js";
import { crearServidor, URL_FALSA } from "./servidor.js";

export const CORREO = "ana@ejemplo.test";
export const CLAVE = "una-de-prueba";

// Los reintentos que quedan pendientes no deben alargar las pruebas.
const esperarDeVerdad = globalThis.setTimeout;
globalThis.setTimeout = (...argumentos) => {
  const reloj = esperarDeVerdad(...argumentos);
  reloj.unref?.();
  return reloj;
};

/**
 * Una visita a la app con cuenta, sin pantallas. Con el mismo `guardado`, es el mismo navegador.
 * `llegadas`: cuántas veces ha avisado de que hay algo nuevo que pintar.
 */
export function crearVisita({ servidor = crearServidor(), guardado = crearMemoria(), fotos = new Map(), dia = "2027-01-05" } = {}) {
  const sesion = crearSesion({ url: URL_FALSA, clave: "publica", guardado, cargar: servidor.cargar });
  const fotosDe = (base = "cauce") => fotos.get(base) ?? fotos.set(base, crearFotosMemoria()).get(base);
  let turno = Promise.resolve();
  const visita = {
    servidor, guardado, sesion, fotosDe, dia, llegadas: 0, estados: [],
    /** El almacén de la cuenta, como lo prepara la app. */
    almacen: () => crearAlmacen(visita.cuenta.persistencia(), ahora, visita.cuenta.fotos()),
    datos: () => visita.cuenta.persistencia().leer(),
  };
  const ahora = () => new Date(`${visita.dia}T10:00:00`);
  visita.cuenta = crearCuenta({
    guardado, sesion, fotosDe, ahora,
    bloquear: (accion) => (turno = turno.then(accion, accion)),
    enLinea: () => servidor.conectado,
    alCambiar: (estado) => visita.estados.push(estado),
    alLlegar: () => (visita.llegadas += 1),
  });
  return visita;
}

/** La sesión de ese navegador deja de valer y hay que renovarla. */
export function caducar(servidor, guardado) {
  servidor.caducarSesiones();
  const suya = JSON.parse(guardado.getItem("cauce:sesion"));
  guardado.setItem("cauce:sesion", JSON.stringify({ ...suya, expires_at: 1 }));
}

export async function crearDispositivo(servidor, { dia = "2027-01-05", datos = null } = {}) {
  const guardado = crearMemoria();
  const sesion = crearSesion({ url: URL_FALSA, clave: "publica", guardado, cargar: servidor.cargar });
  const usuario = await sesion.entrar(CORREO, CLAVE);
  const nube = crearNube(await sesion.cliente(), usuario.id);
  const persistencia = crearPersistenciaLocal(guardado);
  const base = crearBase(guardado, "base");
  if (datos) persistencia.escribir(structuredClone(datos));
  const local = { leer: () => (persistencia.existe() ? persistencia.leer() : null), escribir: persistencia.escribir };
  const dispositivo = {
    dia,
    nube,
    base,
    persistencia,
    almacen: crearAlmacen(persistencia, () => new Date(`${dispositivo.dia}T10:00:00`)),
    datos: () => persistencia.leer(),
    cambiar(accion) {
      const suyos = persistencia.leer();
      accion(suyos);
      persistencia.escribir(suyos);
    },
    sincronizar: () => sincronizar({ local, base, nube }),
    pendientes: () => contarPendientes(persistencia.leer(), base.leer()),
    local,
  };
  return dispositivo;
}

/** Móvil y ordenador de la misma persona, con los mismos datos y ya de acuerdo. */
export async function crearPareja(preparar = () => {}, dia) {
  const servidor = crearServidor();
  servidor.alta(CORREO, CLAVE);
  const datos = crearDatosVacios();
  preparar(datos);
  const movil = await crearDispositivo(servidor, { datos, dia });
  await movil.sincronizar();
  const ordenador = await crearDispositivo(servidor, { dia });
  await ordenador.sincronizar();
  /** Sincroniza los dos hasta que no quede nada. */
  const acordar = async (...orden) => {
    for (const uno of [...(orden.length ? orden : [movil, ordenador]), movil, ordenador]) await uno.sincronizar();
  };
  return { servidor, movil, ordenador, acordar };
}
