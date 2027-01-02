// Junta los cambios de dos dispositivos. Sin DOM ni red.
// `base` es la última versión que coincidió con la nube. Al comparar con ella lo de aquí y lo de la nube se sabe
// qué ha cambiado en cada lado, también lo borrado. Reglas:
// - Cambios en filas o en campos distintos: se quedan todos.
// - El mismo campo en los dos: gana el de aquí, que es el último que se sincroniza.
// - Uno borra y el otro edita: se queda lo editado.
// - En las listas de un día, tick a tick.
import { MAXIMO_VASOS, contarVasos } from "../modulos/agua.js";
import { PIEZAS_MAXIMAS } from "../plan/tablero.js";
import { crearFilas, iguales, TABLAS } from "./filas.js";

const esObjeto = (valor) => typeof valor === "object" && valor !== null && !Array.isArray(valor);
const estaVacio = (valor) => !valor || (Array.isArray(valor) && valor.length === 0);

/** Un valor de los tres lados. Con `base` undefined, lo que solo está relleno en un lado no se pierde. */
function unirValor(base, aqui, nube, alChocar = (_, suyo) => suyo) {
  if (iguales(aqui, nube)) return aqui;
  if (base === undefined) return estaVacio(nube) ? aqui : estaVacio(aqui) ? nube : alChocar(base, aqui, nube);
  if (iguales(aqui, base)) return nube;
  if (iguales(nube, base)) return aqui;
  return alChocar(base, aqui, nube);
}

/** Un objeto, campo a campo. `reglas`: qué hacer con los campos que no se sustituyen enteros. */
function unirCampos(base, aqui, nube, reglas = {}) {
  const unido = {};
  for (const campo of new Set([...Object.keys(aqui), ...Object.keys(nube)])) {
    const valor = unirValor(base?.[campo], aqui[campo], nube[campo], reglas[campo]);
    if (valor !== undefined) unido[campo] = valor;
  }
  return unido;
}

/** Listas de objetos que se reconocen por una clave. Manda el orden de aquí; lo nuevo de la nube va detrás. */
const unirPor = (claveDe, reglas) => (base, aqui, nube) => {
  const porClave = (lista) => new Map((lista ?? []).map((uno) => [claveDe(uno), uno]));
  const [deBase, deAqui, deNube] = [base, aqui, nube].map(porClave);
  return [...new Set([...deAqui.keys(), ...deNube.keys()])].flatMap((clave) => {
    const unido = unirFila(deBase.get(clave), deAqui.get(clave), deNube.get(clave), reglas);
    return unido ? [unido] : [];
  });
};

/** Un elemento de los tres lados, o null si se ha borrado. */
function unirFila(base, aqui, nube, reglas) {
  if (aqui && nube) return unirCampos(base, aqui, nube, reglas);
  const queda = aqui ?? nube ?? null;
  // Falta en un lado. Si estaba en la base, es que se ha borrado: solo vuelve si en el otro se ha editado.
  return base && queda && mismoContenido(base, queda) ? null : queda;
}

/** El orden no cuenta como edición: si no, mover algo haría volver lo borrado. */
const mismoContenido = (una, otra) => iguales({ ...una, posicion: 0 }, { ...otra, posicion: 0 });

const unirConjunto = (base, aqui, nube) => {
  if (!Array.isArray(aqui) || !Array.isArray(nube)) return aqui;
  const antes = base ?? [];
  return [...new Set([...aqui, ...nube])].filter((uno) => (antes.includes(uno) ? aqui.includes(uno) && nube.includes(uno) : true));
};

/** Vasos, uno a uno. Si se ha cambiado el objetivo, se conserva el mayor número de llenos. */
function unirVasos(base, aqui, nube) {
  if (!Array.isArray(aqui) || !Array.isArray(nube)) return aqui ?? nube;
  if (aqui.length === nube.length) {
    const suya = base?.length === aqui.length ? base : [];
    return aqui.map((vaso, indice) => unirValor(suya[indice] ?? undefined, vaso, nube[indice]));
  }
  const largo = Math.min(MAXIMO_VASOS, base?.length === aqui.length ? nube.length : aqui.length);
  const llenos = Math.max(contarVasos(aqui), contarVasos(nube));
  return Array.from({ length: largo }, (_, indice) => indice < llenos);
}

/** Resultado de un día: por módulo, el lado que vio más cosas hechas. */
const unirResultado = (base, aqui, nube) => {
  if (!aqui || !nube) return aqui ?? nube;
  const modulos = new Map(aqui.map((parte) => [parte.modulo, parte]));
  for (const parte of nube) if (!(modulos.get(parte.modulo)?.hecho >= parte.hecho)) modulos.set(parte.modulo, parte);
  return [...modulos.values()];
};

function unirPiezas(base, aqui, nube) {
  const unidas = unirPor(({ id }) => id)(base, aqui, nube);
  return unidas.length > PIEZAS_MAXIMAS ? aqui : unidas;
}

/** Lo que la app recuerda de un día para otro: de dos días distintos vale el último. */
const delUltimoDia = (alCoincidir) => (base, aqui, nube) => {
  const [suyo, otro] = [aqui?.dia ?? "", nube?.dia ?? ""];
  if (suyo !== otro) return suyo > otro ? aqui : nube;
  return alCoincidir(base?.dia === aqui?.dia ? base : undefined, aqui, nube);
};
const ESTADO = {
  frase: delUltimoDia((_, aqui) => aqui),
  montana: (base, aqui, nube) => unirCampos(base, aqui, nube, { semestral: unirCampos, anual: unirCampos }),
  aligerado: delUltimoDia((_, aqui) => aqui),
  recolocacion: delUltimoDia((base, aqui, nube) => unirCampos(base, aqui, nube, { cambios: unirPor(({ motivo, id }) => `${motivo} ${id}`) })),
};

const porClave = unirPor(({ clave }) => clave);
const REGLAS = {
  perfiles: {
    modulos: unirConjunto,
    novedades: unirConjunto,
    estado: (base, aqui, nube) => unirCampos(base, aqui, nube, ESTADO),
  },
  suplementos: { tomas: unirPor(({ id }) => id) },
  proyectos: { pasos: unirPor(({ texto, fecha }) => `${fecha} ${texto}`) },
  renovaciones: { historial: unirPor(({ hecha, fecha }) => fecha ?? hecha) },
  tableros: { piezas: unirPiezas },
  dias: { vasos: unirVasos, actividades: porClave, rutinas: porClave, resultado: unirResultado },
};

/** Devuelve `{ filas, dudosas }`. `dudosas`: las que han cambiado en los dos lados, [{ tabla, id }]. */
export function unirFilas(base, aqui, nube) {
  const filas = crearFilas();
  const dudosas = [];
  for (const tabla of TABLAS) {
    for (const id of new Set([...aqui[tabla].keys(), ...nube[tabla].keys()])) {
      const [suBase, suya, otra] = [base, aqui, nube].map((lado) => lado[tabla].get(id));
      const unida = unirFila(suBase, suya, otra, REGLAS[tabla]);
      if (unida) filas[tabla].set(id, unida);
      if (!iguales(suya, otra) && !iguales(suya, suBase) && !iguales(otra, suBase)) dudosas.push({ tabla, id });
    }
  }
  ponerDeAcuerdo(base, aqui, nube, filas);
  contarBotes(base, aqui, nube, filas);
  quitarAvisosRepetidos(filas);
  acordarSaldos(base, aqui, nube, filas);
  return { filas, dudosas };
}

/**
 * Los saldos de «Mi dinero». Si los dos han puesto al día lo mismo y uno solo repitió lo que ya había, vale el
 * que lo cambió. Y si uno borra una cuenta mientras el otro le apunta un saldo, la cuenta vuelve con su historia.
 */
function acordarSaldos(base, aqui, nube, filas) {
  for (const [id, fila] of filas.saldos) {
    const [suya, otra] = [aqui.saldos.get(id), nube.saldos.get(id)];
    if (!suya || !otra || base.saldos.has(id) || suya.saldo === otra.saldo) continue;
    const anterior = [...base.saldos.values()].filter(({ cuenta_id: cuenta, dia }) => cuenta === fila.cuenta_id && dia < fila.dia).sort((una, dos) => (una.dia < dos.dia ? 1 : -1))[0];
    if (suya.saldo === anterior?.saldo) filas.saldos.set(id, { ...fila, saldo: otra.saldo });
  }
  const sueltas = new Set([...filas.saldos.values()].map(({ cuenta_id: cuenta }) => cuenta).filter((cuenta) => !filas.cuentas.has(cuenta)));
  for (const cuenta of sueltas) {
    const lado = [aqui, nube].find((uno) => uno.cuentas.has(cuenta));
    if (!lado) continue;
    filas.cuentas.set(cuenta, lado.cuentas.get(cuenta));
    for (const [id, fila] of lado.saldos) if (fila.cuenta_id === cuenta && !filas.saldos.has(id)) filas.saldos.set(id, fila);
  }
}

const cambiosDe = (filas) => filas.perfiles.get("perfil")?.estado?.recolocacion?.cambios ?? [];
/** Quita las partes que creó la app al partir una tarea, si nadie las ha tocado después. */
function quitarPartes(tareas, { partes }, suyas, menos = []) {
  for (const { id } of partes.slice(1)) {
    const tarea = tareas.get(id);
    if (tarea && !menos.includes(id) && !tarea.hecha && suyas.has(id) && mismoContenido(tarea, suyas.get(id))) tareas.delete(id);
  }
}

/** Los dos dispositivos pueden haber movido solos la misma tarea atrasada. Que no salga dos veces. */
function ponerDeAcuerdo(base, aqui, nube, filas) {
  const { tareas } = filas;
  /** Si los dos lados partían de la tarea sin mover. Si no, uno ya había visto lo que hizo el otro. */
  const esNuevo = ({ id, fecha, minutos }) => base.tareas.get(id)?.fecha === fecha && base.tareas.get(id).minutos === minutos;
  // Una la movió y en la otra ya estaba hecha: vale hecha, en el día en que se hizo.
  for (const [una, otra] of [[aqui, nube], [nube, aqui]]) {
    for (const cambio of cambiosDe(una).filter(esNuevo)) {
      const hecha = otra.tareas.get(cambio.id);
      if (!hecha?.hecha || base.tareas.get(cambio.id)?.hecha || una.tareas.get(cambio.id)?.hecha || !tareas.has(cambio.id)) continue;
      tareas.set(cambio.id, { ...tareas.get(cambio.id), fecha: hecha.fecha, minutos: hecha.minutos, hecha: true });
      quitarPartes(tareas, cambio, una.tareas);
    }
  }
  // Las dos la partieron, de forma distinta: se queda la de aquí.
  for (const cambio of cambiosDe(aqui).filter((uno) => uno.partes.length > 1 && esNuevo(uno))) {
    const otro = cambiosDe(nube).find((uno) => uno.id === cambio.id && esNuevo(uno));
    if (otro) quitarPartes(tareas, otro, nube.tareas, cambio.partes.map(({ id }) => id));
  }
}

/**
 * Las tomas que quedan de cada suplemento. Lo que no cambia al marcar es lo que trajo el bote: lo que queda más
 * lo ya tomado. Se junta eso y después se restan las tomas marcadas entre los dos.
 */
function contarBotes(base, aqui, nube, filas) {
  const lados = [base, aqui, nube, filas].map((lado) => ({ lado, tomadas: contarTomadas(lado) }));
  const boteEn = ({ lado, tomadas }, id) => (lado.suplementos.has(id) ? lado.suplementos.get(id).quedan + (tomadas.get(id) ?? 0) : undefined);
  for (const [id, fila] of filas.suplementos) {
    const [deBase, deAqui, deNube] = lados.slice(0, 3).map((lado) => boteEn(lado, id));
    if (deAqui === undefined || deNube === undefined) continue;
    const bote = deAqui === deBase ? deNube : deAqui;
    filas.suplementos.set(id, { ...fila, quedan: Math.max(0, bote - (lados[3].tomadas.get(id) ?? 0)) });
  }
}

/** Tomas marcadas que se restaron del bote: Map(id del suplemento → cuántas). */
function contarTomadas({ dias }) {
  const tomadas = new Map();
  for (const { rutinas } of dias.values()) {
    for (const { clave, restada } of rutinas ?? []) {
      const id = clave.split(":")[1];
      if (restada) tomadas.set(id, (tomadas.get(id) ?? 0) + 1);
    }
  }
  return tomadas;
}

/** Un solo aviso de reponer por suplemento, aunque cada dispositivo haya creado el suyo. */
function quitarAvisosRepetidos({ renovaciones }) {
  const vistos = new Map();
  const pendientes = [...renovaciones.values()].filter((una) => una.suplemento_id && !una.hecha).sort((una, otra) => (una.id < otra.id ? -1 : 1));
  for (const una of pendientes) {
    const primero = vistos.get(una.suplemento_id);
    if (!primero) vistos.set(una.suplemento_id, una);
    else if (mismoContenido({ ...una, id: "", fecha: null, dia: null }, { ...primero, id: "", fecha: null, dia: null })) renovaciones.delete(una.id);
  }
}
