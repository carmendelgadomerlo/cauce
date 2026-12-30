// Lee una copia descargada antes. El archivo puede venir de cualquier sitio, así que
// se comprueba entero y solo se aceptan los campos conocidos.
import { buscarModulo } from "../modulos/catalogo.js";
import { esObjetivoAgua } from "../modulos/agua.js";
import { COLECCIONES, limpiar, MOMENTOS } from "../modulos/colecciones.js";
import { esClave, esHora } from "../plan/fechas.js";

const exigir = (condicion) => {
  if (!condicion) throw new Error("La copia no es válida.");
};
const esObjeto = (valor) => typeof valor === "object" && valor !== null && !Array.isArray(valor);
const esId = (valor) => typeof valor === "string" && /^[\w-]{1,64}$/.test(valor);
const esMinutos = (valor) => Number.isInteger(valor) && valor >= 0 && valor <= 24 * 60;

function leerLista(coleccion, elementos) {
  exigir(Array.isArray(elementos));
  const ids = new Set();
  return elementos.map((elemento) => {
    exigir(esObjeto(elemento) && esId(elemento.id) && !ids.has(elemento.id));
    ids.add(elemento.id);
    const limpio = { id: elemento.id, ...limpiar(coleccion, elemento) };
    if (coleccion === "objetivos" && elemento.semanalDesde) {
      exigir(esClave(elemento.semanalDesde));
      return { ...limpio, semanalDesde: elemento.semanalDesde };
    }
    if (coleccion === "proyectos" && elemento.objetivoId) {
      exigir(esId(elemento.objetivoId));
      return { ...limpio, objetivoId: elemento.objetivoId };
    }
    if (coleccion !== "tareas") return limpio;
    exigir(typeof elemento.hecha === "boolean");
    return { ...limpio, hecha: elemento.hecha };
  });
}

/** Objeto con un valor por día: { "2026-12-30": valor }. */
function leerDias(dias, leerValor) {
  exigir(esObjeto(dias));
  return Object.fromEntries(
    Object.entries(dias).map(([clave, valor]) => {
      exigir(esClave(clave));
      return [clave, leerValor(valor)];
    }),
  );
}

function leerActividad(actividad) {
  exigir(esObjeto(actividad));
  const { clave, modulo, objetivoId, titulo, minutos, hecha } = actividad;
  exigir(typeof clave === "string" && clave.length <= 100 && buscarModulo(modulo)?.disponible);
  exigir(typeof titulo === "string" && titulo.length <= 300 && esMinutos(minutos) && typeof hecha === "boolean");
  if (objetivoId === undefined) return { clave, modulo, titulo, minutos, hecha };
  exigir(esId(objetivoId));
  return { clave, modulo, objetivoId, titulo, minutos, hecha };
}

function leerRutina(rutina) {
  exigir(esObjeto(rutina));
  const { clave, modulo, titulo, detalle, momento, hora } = rutina;
  exigir(typeof clave === "string" && clave.length <= 100 && buscarModulo(modulo)?.disponible);
  exigir([titulo, detalle].every((texto) => typeof texto === "string" && texto.length <= 300));
  exigir(MOMENTOS.some((uno) => uno.id === momento));
  exigir(hora === null || esHora(hora));
  return { clave, modulo, titulo, detalle, momento, hora };
}

/** Convierte el texto de una copia en datos listos para guardar, o lanza un error. */
export function leerCopia(texto, vacios) {
  const copia = JSON.parse(texto);
  exigir(esObjeto(copia) && copia.version === vacios.version);
  // Una copia antigua puede no tener los módulos que llegaron después.
  const datos = { ...vacios, ...copia };

  exigir(esObjeto(datos.preferencias) && Array.isArray(datos.preferencias.modulos));
  const { maximoDiario, modulos } = datos.preferencias;
  exigir(Number.isInteger(maximoDiario) && maximoDiario >= 30 && maximoDiario <= 1440);

  const listas = Object.fromEntries(
    Object.keys(COLECCIONES).map((coleccion) => [coleccion, leerLista(coleccion, datos[coleccion])]),
  );
  const objetivos = new Set(listas.objetivos.map((objetivo) => objetivo.id));
  for (const uno of [...listas.tareas, ...listas.proyectos]) {
    if (uno.objetivoId && !objetivos.has(uno.objetivoId)) uno.objetivoId = null;
  }

  exigir(esObjeto(datos.agua) && (datos.agua.objetivo === null || esObjetivoAgua(datos.agua.objetivo)));

  // De la recolocación solo se conserva el día, para no mover dos veces. Los avisos y lo aligerado hoy no se restauran.
  const { dia, deshecho } = datos.recolocacion ?? {};
  exigir((dia === null || esClave(dia)) && typeof deshecho === "boolean");

  return {
    ...vacios,
    ...listas,
    recolocacion: { dia, deshecho, cambios: [] },
    preferencias: {
      maximoDiario,
      modulos: ["plan", ...new Set(modulos.filter((id) => id !== "plan" && buscarModulo(id)?.disponible))],
    },
    energia: leerDias(datos.energia, (nivel) => {
      exigir([1, 2, 3, 4, 5].includes(nivel));
      return nivel;
    }),
    actividades: leerDias(datos.actividades, (lista) => {
      exigir(Array.isArray(lista));
      return lista.map(leerActividad);
    }),
    rutinas: leerDias(datos.rutinas, (lista) => {
      exigir(Array.isArray(lista));
      return lista.map(leerRutina);
    }),
    agua: {
      objetivo: datos.agua.objetivo,
      dias: leerDias(datos.agua.dias, (vasos) => {
        exigir(Array.isArray(vasos) && esObjetivoAgua(vasos.length) && vasos.every((vaso) => typeof vaso === "boolean"));
        return vasos;
      }),
    },
  };
}
