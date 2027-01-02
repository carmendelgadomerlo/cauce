// La cuenta que se usa en este dispositivo: sus datos, cuándo se sincronizan y el primer inicio de sesión.
// Sin DOM: las pantallas hablan con esto y no con Supabase. Lo que se guarda en localStorage:
// - `cauce:cuenta` = { id, correo, lista, traspaso }. Va aparte de la sesión: si la sesión caduca, se sabe de
//   quién son los datos y la app se puede seguir usando. `lista`: ya se ha decidido con qué datos se empieza.
//   `traspaso`: se está subiendo lo de «sin cuenta», que no se borra hasta comprobar que ha llegado.
// - `cauce:datos:u:ID`, sus datos; `cauce:base:ID`, cómo estaba la nube la última vez (ver sincronizar.js), y
//   `cauce:copia:ID`, lo que había antes de subir o sustituir algo.
import { aClave } from "../plan/fechas.js";
import { fotosUsadas } from "../plan/tablero.js";
import { crearDatosVacios } from "./almacen.js";
import { aDatos, aFilas, contarDiferencias, crearFilas, diferencias, PERFIL, TABLAS } from "./filas.js";
import { crearFotosNavegador } from "./fotos.js";
import { CLAVE_DATOS, crearPersistenciaLocal } from "./local.js";
import { crearNube, ErrorNube } from "./nube.js";
import { clavesDe, ErrorSesion } from "./sesion.js";
import { comprobarSubida, contarPendientes, crearBase, leerNube, sincronizar } from "./sincronizar.js";

const CLAVE_CUENTA = "cauce:cuenta";
const ESPERA_TRAS_CAMBIO = 3000;
const ESPERA_AL_EMPEZAR = 3000;
const ESPERA_AL_SALIR = 10_000;
const REINTENTOS = [5, 15, 60, 300, 900]; // segundos

/** Solo una pestaña sincroniza a la vez. */
const bloquearPestanas = (accion) => (globalThis.navigator?.locks ? navigator.locks.request("cauce:sincronizar", accion) : accion());

const conTope = (promesa, tiempo) => {
  let reloj;
  return Promise.race([promesa, new Promise((resolver) => (reloj = setTimeout(resolver, tiempo)))]).finally(() => clearTimeout(reloj));
};

export function crearCuenta({
  guardado,
  sesion,
  fotosDe = crearFotosNavegador,
  ahora = () => new Date(),
  bloquear = bloquearPestanas,
  enLinea = () => globalThis.navigator?.onLine !== false,
  alCambiar = () => {},
  alLlegar = () => {},
}) {
  let estado = "al-dia";
  let enCurso = null;
  let reloj = null;
  let fallos = 0;
  let diaPreparado = null;
  let preparando = null;

  const actual = () => JSON.parse(guardado.getItem(CLAVE_CUENTA));
  const apuntar = (cambios) => guardado.setItem(CLAVE_CUENTA, JSON.stringify({ ...actual(), ...cambios }));
  const poner = (nuevo) => {
    if (estado === nuevo) return;
    estado = nuevo;
    alCambiar(nuevo);
  };

  // --- Datos de la cuenta en este dispositivo

  const sinCuenta = crearPersistenciaLocal(guardado);
  const claveDatos = (id) => `${CLAVE_DATOS}:u:${id}`;
  const claveCopia = (id) => `cauce:copia:${id}`;
  const baseDe = (id) => crearBase(guardado, `cauce:base:${id}`);
  const fotosDeCuenta = (id) => fotosDe(`cauce-u-${id}`);

  /** Lo que usa la sincronización. Si mientras tanto se ha cerrado la sesión, no vuelve a escribir nada. */
  function localDe(id) {
    const persistencia = crearPersistenciaLocal(guardado, claveDatos(id));
    return {
      leer: () => (persistencia.existe() ? persistencia.leer() : null),
      escribir(datos) {
        if (actual()?.id !== id) throw new ErrorNube("caducada");
        persistencia.escribir(datos);
      },
    };
  }

  /** La misma, para el almacén: cada guardado pide una sincronización unos segundos después. */
  function persistencia() {
    const { id } = actual();
    const suya = crearPersistenciaLocal(guardado, claveDatos(id));
    const { escribir } = localDe(id);
    return {
      ...suya,
      escribir(datos) {
        escribir(datos);
        programar(ESPERA_TRAS_CAMBIO);
      },
    };
  }

  // --- Cuándo se sincroniza

  function programar(tiempo) {
    clearTimeout(reloj);
    reloj = setTimeout(() => sincronizarYa().catch(() => {}), tiempo);
  }

  async function conectar() {
    if (!enLinea()) throw new ErrorNube("conexion");
    const usuario = await sesion.usuario();
    if (usuario.id !== actual()?.id) throw new ErrorNube("caducada");
    return crearNube(await sesion.cliente(), usuario.id);
  }

  /** Sincroniza ahora, o espera a la que esté en marcha. Si falla, lo apunta, lo repetirá y lanza el error. */
  function sincronizarYa(progreso) {
    if (!actual()?.lista) return Promise.resolve();
    clearTimeout(reloj);
    enCurso ??= bloquear(() => hacer(progreso)).finally(() => (enCurso = null));
    return enCurso;
  }

  async function hacer(progreso) {
    try {
      const nube = await conectar();
      const { id } = actual();
      poner("subiendo");
      const { haCambiado, faltan } = await sincronizar({ local: localDe(id), base: baseDe(id), nube, progreso });
      // Mientras falte algo por subir, lo de «sin cuenta» no se quita de este dispositivo.
      if (actual()?.traspaso && !faltan) await terminarTraspaso(nube);
      fallos = 0;
      poner(faltan ? "incompleta" : "al-dia");
      if (haCambiado) alLlegar();
    } catch (error) {
      if (!actual()) return; // Se ha cerrado la sesión mientras tanto.
      const tipo = ["conexion", "caducada", "antigua"].includes(error.tipo) ? error.tipo : "error";
      if (tipo === "conexion" || tipo === "error") {
        programar(REINTENTOS[Math.min(fallos, REINTENTOS.length - 1)] * 1000);
        fallos += 1;
      }
      poner(tipo);
      throw error;
    }
  }

  /**
   * Antes de la primera lectura de cada día se baja lo de la nube, sin esperar más de tres segundos. Así, lo que
   * la app hace sola al empezar el día parte de lo que ya hizo otro dispositivo.
   */
  function prepararDia() {
    const dia = aClave(ahora());
    if (diaPreparado === dia) return preparando;
    diaPreparado = dia;
    preparando = conTope(sincronizarYa().catch(() => {}), ESPERA_AL_EMPEZAR).then(() => {});
    return preparando;
  }

  // --- Primer inicio de sesión en este dispositivo

  const estaVacia = (filas) => TABLAS.every((tabla) => filas[tabla].size === 0);
  const datosSinCuenta = () => {
    const datos = sinCuenta.existe() ? sinCuenta.leer() : null;
    return datos && tieneAlgo(datos) ? datos : null;
  };

  /** Guarda lo que se va a subir o a sustituir, por si hace falta volver atrás. */
  const guardarCopia = (id, datos) => guardado.setItem(claveCopia(id), JSON.stringify({ dia: aClave(ahora()), datos }));

  /** Pasa las imágenes propias que usan los datos de un sitio a otro del mismo dispositivo. */
  async function copiarFotos(datos, desde, hasta) {
    for (const foto of fotosUsadas(datos)) {
      const imagen = await desde.leer(foto).catch(() => null);
      if (imagen) await hasta.guardar(foto, imagen);
    }
  }

  /** Lo de «sin cuenta» ya es de la cuenta. Solo se quita de ahí si lo que hay en la nube es igual. */
  async function terminarTraspaso(nube) {
    const { id } = actual();
    if (!(await comprobarSubida({ local: localDe(id), base: baseDe(id), nube }))) throw new ErrorNube("otro");
    for (const clave of clavesDe(guardado, `${CLAVE_DATOS}:v`)) {
      // Se quita antes de ponerla en su sitio nuevo, para que no haga falta espacio para las dos.
      const texto = guardado.getItem(clave);
      guardado.removeItem(clave);
      guardado.setItem(clave.replace(CLAVE_DATOS, claveDatos(id)), texto);
    }
    guardado.removeItem(CLAVE_DATOS);
    apuntar({ traspaso: false });
    await fotosDe().vaciar().catch(() => {});
  }

  /** Mira qué hay aquí y en la cuenta: { caso, aqui, enCuenta }. Los dos últimos son resúmenes o null. */
  async function mirarPrimeraVez() {
    const nube = await conectar();
    const { filas } = await leerNube(nube);
    if ((filas.perfiles.get(PERFIL)?.version_datos ?? 0) > crearDatosVacios().version) throw new ErrorNube("antigua");
    const enCuenta = estaVacia(filas) ? null : aDatos(filas, crearDatosVacios());
    const aqui = datosSinCuenta();
    const caso = enCuenta ? (aqui ? "elegir" : "bajar") : aqui ? "subir" : "nueva";
    return { caso, aqui: aqui && resumir(aqui), enCuenta: enCuenta && resumir(enCuenta) };
  }

  /**
   * Empieza a usar la cuenta. `con`: "aqui" sube lo de este dispositivo y sustituye lo que haya en la nube;
   * "cuenta" baja lo de la nube, y "nada" empieza de cero.
   */
  async function empezarCon(con, progreso) {
    const { id } = actual();
    if (con === "aqui") {
      const nube = await conectar();
      const { filas, marcas } = await leerNube(nube);
      const datos = sinCuenta.leer();
      guardarCopia(id, estaVacia(filas) ? datos : aDatos(filas, crearDatosVacios()));
      await copiarFotos(datos, fotosDe(), fotosDeCuenta(id));
      // Con la nube de ahora como base, lo que no esté aquí se borra de ella.
      baseDe(id).escribir({ filas, marcas });
      localDe(id).escribir(datos);
      apuntar({ lista: true, traspaso: true });
    } else {
      if (con === "nada") localDe(id).escribir(crearDatosVacios());
      else baseDe(id).escribir({ filas: crearFilas(), marcas: crearFilas() });
      apuntar({ lista: true });
    }
    diaPreparado = aClave(ahora());
    preparando = null;
    try {
      await sincronizarYa(progreso);
    } catch (error) {
      // Sin nada bajado no se puede empezar. Si se estaba subiendo, lo de aquí ya sirve y se seguirá intentando.
      if (con === "cuenta" && !localDe(id).leer()) apuntar({ lista: false });
      throw error;
    }
  }

  // --- Entrar y salir

  /** Apunta quién ha entrado. Si ya había otra cuenta en el dispositivo, antes hay que cerrarla. */
  async function asignar(usuario) {
    const antes = actual();
    if (antes && antes.id !== usuario.id) {
      await sesion.salir();
      poner("caducada");
      throw new ErrorSesion("datos", "En este dispositivo está abierta otra cuenta. Ciérrala antes en Ajustes.");
    }
    apuntar(usuario);
    poner("al-dia");
    if (antes?.lista) programar(0);
  }

  const pendientes = () => {
    const { id, lista } = actual() ?? {};
    const datos = lista ? localDe(id).leer() : null;
    return datos ? contarPendientes(datos, baseDe(id).leer()) : 0;
  };

  /** Quita de este dispositivo todo lo de la cuenta. Lo de «sin cuenta» no se toca. */
  async function olvidar() {
    const { id } = actual();
    clearTimeout(reloj);
    guardado.removeItem(CLAVE_CUENTA); // Lo primero: así nada vuelve a escribir.
    for (const clave of [...clavesDe(guardado, claveDatos(id)), `cauce:base:${id}`, claveCopia(id)]) guardado.removeItem(clave);
    await sesion.salir();
    await fotosDeCuenta(id).vaciar().catch(() => {});
    diaPreparado = null;
    poner("al-dia");
  }

  return {
    actual,
    lista: () => Boolean(actual()?.lista),

    /** "al-dia", "subiendo", "conexion", "caducada", "antigua", "incompleta" (a la nube le faltan tablas) o "error". */
    estado: () => estado,
    pendientes,

    persistencia,
    fotos: () => fotosDeCuenta(actual().id),
    sincronizar: sincronizarYa,
    prepararDia,

    async entrar(correo, contrasena) {
      await asignar(await sesion.entrar(correo, contrasena));
    },

    pedirEnlace: (correo, volverA) => sesion.pedirEnlace(correo, volverA),
    crearCuenta: (correo, contrasena, volverA) => sesion.crearCuenta(correo, contrasena, volverA),

    /** Abre la sesión con el código del correo. Devuelve el correo de la cuenta. */
    async usarEnlace(codigo) {
      const usuario = await sesion.usarEnlace(codigo);
      await asignar(usuario);
      return usuario.correo;
    },

    ponerContrasena: (nueva) => sesion.cambiarContrasena(nueva),

    async cambiarContrasena(antes, nueva) {
      await sesion.comprobar(actual().correo, antes);
      await sesion.cambiarContrasena(nueva);
    },

    mirarPrimeraVez,
    empezarCon,

    /** Los datos de «sin cuenta» o los de la nube, en texto, para descargarlos antes de sustituirlos. */
    async copiaDe(donde) {
      if (donde === "aqui") return JSON.stringify(sinCuenta.leer(), null, 2);
      return JSON.stringify(aDatos((await leerNube(await conectar())).filas, crearDatosVacios()), null, 2);
    },

    /** Antes de restaurar una copia: baja lo último, para que la copia sustituya también eso, y guarda lo que había. */
    async antesDeRestaurar() {
      await conTope(sincronizarYa().catch(() => {}), ESPERA_AL_SALIR);
      const { id } = actual();
      const datos = localDe(id).leer();
      if (datos) guardarCopia(id, datos);
    },

    /** La copia que se guardó antes de subir o sustituir algo: { dia, datos } o null. */
    copiaAnterior: () => (actual() ? JSON.parse(guardado.getItem(claveCopia(actual().id))) : null),

    /** Borra la cuenta de Supabase, con todo lo suyo, y después lo que hay en este dispositivo. No se puede deshacer. */
    async borrar(contrasena) {
      await sesion.comprobar(actual().correo, contrasena);
      clearTimeout(reloj);
      await enCurso?.catch(() => {});
      await (await conectar()).borrarCuenta();
      await olvidar();
    },

    /** Intenta subir lo que falte antes de salir. Devuelve cuántos cambios siguen sin subir. */
    async antesDeSalir() {
      if (actual()?.lista && pendientes()) await conTope(sincronizarYa().catch(() => {}), ESPERA_AL_SALIR);
      return pendientes();
    },

    salir: olvidar,
  };
}

// --- Resúmenes, para elegir con qué datos se empieza

const seHaHecho = (datos, dia) =>
  datos.energia[dia] !== undefined ||
  datos.animo[dia] !== undefined ||
  Boolean(datos.actividades[dia]?.some(({ hecha, apuntado, leidas }) => hecha || apuntado || leidas)) ||
  Boolean(datos.rutinas[dia]?.some(({ hora }) => hora)) ||
  Boolean(datos.agua.dias[dia]?.includes(true));

const diasConAlgo = (datos) =>
  [...new Set([datos.energia, datos.animo, datos.actividades, datos.rutinas, datos.agua.dias].flatMap(Object.keys))].filter((dia) => seHaHecho(datos, dia));

/** Si hay algo que no quiera perder nadie: lo que se escribe, se marca o se elige. */
function tieneAlgo(datos) {
  const sinLoAutomatico = (unos) => {
    const filas = aFilas(unos);
    filas.dias.clear();
    filas.perfiles.set(PERFIL, { ...filas.perfiles.get(PERFIL), estado: {}, resultados_desde: null, novedades: null });
    return filas;
  };
  return diasConAlgo(datos).length > 0 || contarDiferencias(diferencias(sinLoAutomatico(crearDatosVacios()), sinLoAutomatico(datos))) > 0;
}

/** Cuánto hay y cuándo se usó por última vez. */
function resumir(datos) {
  const listas = Object.entries(crearDatosVacios()).filter(([, valor]) => Array.isArray(valor)).map(([lista]) => lista);
  const contadas = ["tareas", "objetivos"];
  const ultimos = [datos.frase.dia, datos.recolocacion.dia, ...diasConAlgo(datos)].filter(Boolean).sort();
  return {
    tareas: datos.tareas.length,
    objetivos: datos.objetivos.length,
    otros: listas.filter((lista) => !contadas.includes(lista)).reduce((suma, lista) => suma + datos[lista].length, 0),
    dias: diasConAlgo(datos).length,
    imagenes: fotosUsadas(datos).length,
    ultimoDia: ultimos.at(-1) ?? null,
  };
}
