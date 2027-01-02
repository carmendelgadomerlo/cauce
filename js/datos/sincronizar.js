// Pone de acuerdo los datos de este dispositivo con los de la nube. Sin DOM: la red llega en `nube`.
// La «base» es cómo estaba la nube la última vez que se juntó con lo de aquí. Lo que aquí es distinto de la base
// es lo que falta por subir: no hace falta apuntarlo aparte, y un corte a medias se puede repetir sin duplicar.
import { corregirDia } from "../plan/resultados.js";
import { crearDatosVacios } from "./almacen.js";
import { aDatos, aFilas, contarDiferencias, contarFilas, crearFilas, desempaquetar, diferencias, empaquetar, PERFIL, TABLAS } from "./filas.js";
import { VERSION } from "./migrar.js";
import { ErrorNube } from "./nube.js";
import { unirFilas } from "./unir.js";

const INTENTOS = 6;
const A_LA_VEZ = 6;
const MODULOS_DEL_DIA = ["deporte", "vision", "proyectos", "suplementos", "skincare", "agua", "libros"];

/** Dónde se guarda la base: { filas, marcas }. */
export function crearBase(guardado, clave) {
  return {
    leer() {
      const texto = guardado.getItem(clave);
      const { filas, marcas } = texto ? JSON.parse(texto) : {};
      return { filas: desempaquetar(filas), marcas: Object.fromEntries(TABLAS.map((tabla) => [tabla, new Map(marcas?.[tabla])])) };
    },
    escribir({ filas, marcas }) {
      guardado.setItem(clave, JSON.stringify({ filas: empaquetar(filas), marcas: Object.fromEntries(TABLAS.map((tabla) => [tabla, [...marcas[tabla]]])) }));
    },
  };
}

/** Cuántas filas de aquí faltan por subir. */
export const contarPendientes = (datos, { filas }) => contarDiferencias(diferencias(filas, aFilas(datos, filas)));

/** Hace varias cosas a la vez, pero no todas: los navegadores y el servidor lo agradecen. */
async function porTurnos(lista, accion) {
  const quedan = [...lista];
  let fallo = null;
  const turno = async () => {
    while (quedan.length && !fallo) await accion(quedan.shift()).catch((error) => (fallo ??= error));
  };
  await Promise.all(Array.from({ length: Math.min(A_LA_VEZ, quedan.length) }, turno));
  if (fallo) throw fallo;
}

/** Junta lo de aquí con lo de la nube y devuelve unos datos válidos. */
function juntar(base, locales, filasNube) {
  const deAqui = aFilas(locales, base);
  const { filas, dudosas } = unirFilas(base, deAqui, filasNube);
  let datos;
  try {
    datos = aDatos(filas, crearDatosVacios());
  } catch {
    // Dos cambios que por separado valen, juntos pueden no valer. Entonces se queda la fila entera de aquí.
    for (const { tabla, id } of dudosas) filas[tabla].set(id, deAqui[tabla].get(id) ?? filasNube[tabla].get(id));
    datos = aDatos(filas, crearDatosVacios());
  }
  // Los días que se han juntado y ya tenían su resultado se vuelven a medir.
  for (const { id } of dudosas.filter(({ tabla }) => tabla === "dias")) {
    for (const modulo of MODULOS_DEL_DIA) if (datos.preferencias.modulos.includes(modulo)) corregirDia(datos, id, modulo);
  }
  return { datos, filas };
}

/**
 * `local`: { leer, escribir }; `leer` da null si aún no hay nada aquí. `base`: ver `crearBase`.
 * Devuelve { haCambiado, faltan }: si ha llegado algo nuevo, y si hay filas que no se han podido subir porque a la
 * nube aún le faltan sus tablas. Si falla, lanza un `ErrorNube`; lo de aquí no se pierde.
 */
export async function sincronizar({ local, base, nube, progreso = () => {} }) {
  let haCambiado = false;
  let faltan = false;
  for (let intento = 1; ; intento += 1) {
    try {
      haCambiado = (await vuelta()) || haCambiado;
      return { haCambiado, faltan };
    } catch (error) {
      // Alguien ha cambiado esa fila mientras tanto: se vuelve a bajar y a juntar.
      if (error.tipo !== "choque" || intento === INTENTOS) throw error;
    }
  }

  /** Lo que ha cambiado en la nube desde la base, ya aplicado a ella. */
  async function bajar() {
    let antes = base.leer();
    const indice = await nube.indice();
    // Una nube sin perfil, cuando lo tenía, no es que se haya borrado todo: se vuelve a subir lo de aquí.
    if (!indice.perfiles.size && antes.marcas.perfiles.size) antes = { filas: crearFilas(), marcas: crearFilas() };
    const sinTabla = TABLAS.filter((tabla) => !indice[tabla]);
    const pedidas = Object.fromEntries(TABLAS.map((tabla) => [tabla, [...(indice[tabla] ?? [])].filter(([id, marca]) => antes.marcas[tabla].get(id) !== marca).map(([id]) => id)]));
    const nuevas = await nube.leer(pedidas);
    const filas = crearFilas();
    const marcas = crearFilas();
    let hayCambios = false;
    for (const tabla of TABLAS) {
      if (!indice[tabla]) {
        // No está: no es que se haya borrado. Se sigue con lo último que se supo.
        [filas[tabla], marcas[tabla]] = [new Map(antes.filas[tabla]), new Map(antes.marcas[tabla])];
        continue;
      }
      const cambiadas = new Set(pedidas[tabla]);
      for (const id of indice[tabla].keys()) {
        const suya = cambiadas.has(id) ? nuevas : antes;
        if (!suya.filas[tabla].has(id)) continue;
        filas[tabla].set(id, suya.filas[tabla].get(id));
        marcas[tabla].set(id, suya.marcas[tabla].get(id));
      }
      hayCambios ||= cambiadas.size > 0 || filas[tabla].size !== antes.filas[tabla].size;
    }
    return { antes: antes.filas, filas, marcas, hayCambios, sinTabla };
  }

  async function vuelta() {
    const { antes, filas: deNube, marcas, hayCambios, sinTabla } = await bajar();
    if ((deNube.perfiles.get(PERFIL)?.version_datos ?? 0) > VERSION) throw new ErrorNube("antigua");

    // Desde aquí y hasta guardar no se espera a nada: nadie puede cambiar los datos en medio.
    const locales = local.leer();
    let datos = locales;
    let despues;
    let haLlegado = false;
    if (hayCambios) {
      try {
        aDatos(deNube, crearDatosVacios());
      } catch {
        throw new ErrorNube("otro"); // Lo que hay en la nube no es válido: no se toca lo de aquí.
      }
      const unido = locales ? juntar(antes, locales, deNube) : { datos: aDatos(deNube, crearDatosVacios()), filas: deNube };
      despues = aFilas(unido.datos, unido.filas);
      haLlegado = !locales || contarDiferencias(diferencias(aFilas(locales, antes), despues)) > 0;
      if (haLlegado) {
        datos = unido.datos;
        local.escribir(datos);
      }
      base.escribir({ filas: deNube, marcas });
    }
    if (!datos) return false; // Ni aquí ni en la nube hay nada.
    despues ??= aFilas(datos, deNube);
    await subir(deNube, marcas, despues, sinTabla);
    return haLlegado;
  }

  async function subir(enNube, marcas, despues, sinTabla) {
    const todos = diferencias(enNube, despues);
    const cambios = todos.filter(({ tabla }) => !sinTabla.includes(tabla));
    faltan = contarDiferencias(todos) > contarDiferencias(cambios);
    const total = contarDiferencias(cambios);
    if (!total) return;
    let hechos = 0;
    const apuntar = (cuantos) => progreso((hechos += cuantos), total);
    try {
      for (const { tabla, crear, cambiar } of cambios) {
        for (let desde = 0; desde < crear.length; desde += 200) {
          const parte = crear.slice(desde, desde + 200);
          const nuevas = await nube.crear(tabla, parte);
          for (const fila of parte) {
            enNube[tabla].set(fila.id, fila);
            marcas[tabla].set(fila.id, nuevas.get(fila.id));
          }
          apuntar(parte.length);
        }
        await porTurnos(cambiar, async ({ id, campos }) => {
          const marca = await nube.cambiar(tabla, id, campos, marcas[tabla].get(id));
          enNube[tabla].set(id, { ...enNube[tabla].get(id), ...campos });
          marcas[tabla].set(id, marca);
          apuntar(1);
        });
      }
      for (const { tabla, borrar } of [...cambios].reverse()) {
        await porTurnos(borrar, async (id) => {
          await nube.borrar(tabla, id, marcas[tabla].get(id));
          enNube[tabla].delete(id);
          marcas[tabla].delete(id);
          apuntar(1);
        });
      }
    } finally {
      // También si se corta: lo que ya ha subido no se sube otra vez.
      base.escribir({ filas: enNube, marcas });
    }
  }
}

/** Baja todo lo que hay en la nube: { filas, marcas }. */
export async function leerNube(nube) {
  const indice = await nube.indice();
  return nube.leer(Object.fromEntries(TABLAS.map((tabla) => [tabla, [...(indice[tabla]?.keys() ?? [])]])));
}

/**
 * Baja todo otra vez y comprueba que es igual a lo de aquí. Si no lo es, deja como base lo que hay de verdad en
 * la nube: así, en la próxima vuelta se sube lo que falte.
 */
export async function comprobarSubida({ local, base, nube }) {
  const enNube = await leerNube(nube);
  const igual = contarFilas(enNube.filas) > 0 && contarDiferencias(diferencias(enNube.filas, aFilas(local.leer(), enNube.filas))) === 0;
  if (!igual) base?.escribir(enNube);
  return igual;
}
