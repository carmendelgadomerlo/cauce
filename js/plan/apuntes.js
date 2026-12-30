// Apuntar lo hecho desde Inicio: minutos de deporte o de un proyecto, y páginas de un libro.
// Se guarda en la misma actividad que se marca en «Tu día», siempre como total del día.
// Por eso nada cuenta dos veces: marcarla después de apuntar deja el mayor de los dos.
import { COLECCIONES } from "../modulos/colecciones.js";
import { minutosHechosDe } from "./duracion.js";

const MODULOS = ["deporte", "proyectos", "libros"];
const PAGINAS_MAXIMAS = 2000; // Al día.
/** Un salto mayor no es lo leído hoy: es que se pone por primera vez, o se corrige, por dónde se va. */
const SALTO_MAXIMO = 100;

/** Páginas leídas de una actividad. Marcada, al menos las previstas. */
export const paginasLeidas = ({ hecha, paginas = 0, leidas = 0 }) => (hecha ? Math.max(paginas, leidas) : leidas);

/** Actividad de hoy de un elemento, o una vacía si no estaba prevista. */
export function actividadDe(datos, hoy, modulo, id) {
  const elemento = datos[modulo].find((uno) => uno.id === id);
  if (!MODULOS.includes(modulo) || !elemento) throw new Error("Ese elemento ya no existe.");
  const lista = datos.actividades[hoy] ?? [];
  const suya = lista.find((actividad) => actividad.clave === `${modulo}:${id}`);
  if (suya) return suya;
  // Un proyecto convertido apunta sus horas en el bloque de su objetivo.
  if (modulo === "proyectos" && elemento.objetivoId) {
    const clave = `objetivo:${elemento.objetivoId}`;
    const bloque = lista.find((actividad) => actividad.clave === clave);
    if (bloque) return bloque;
    const { titulo } = datos.objetivos.find((objetivo) => objetivo.id === elemento.objetivoId);
    return { clave, modulo: "vision", objetivoId: elemento.objetivoId, titulo, minutos: 0, hecha: false };
  }
  const titulo = modulo === "libros" ? `Leer «${elemento.titulo}»` : COLECCIONES[modulo].titulo(elemento);
  return { clave: `${modulo}:${id}`, modulo, titulo, minutos: 0, hecha: false };
}

/** Apunta el total de hoy: páginas en un libro y minutos en lo demás. */
export function apuntar(datos, hoy, modulo, id, total) {
  if (!Number.isInteger(total) || total < 0 || total > (modulo === "libros" ? PAGINAS_MAXIMAS : 1440)) {
    throw new Error("Cantidad no válida.");
  }
  const actividad = actividadDe(datos, hoy, modulo, id);
  const { minutos, paginas } = actividad;
  if (modulo === "libros") {
    const { paginasTotales } = datos.libros.find((libro) => libro.id === id);
    actividad.leidas = paginasTotales ? Math.min(total, paginasTotales - paginaInicial(datos, actividad)) : total;
    // Solo lo de antes de contar por páginas lleva minutos: van en proporción.
    if (paginas && minutos) actividad.apuntado = Math.min(1440, Math.round((minutos * total) / paginas));
    // Sin páginas al día no se sabe si está hecho: eso se marca en «Tu día».
    actividad.hecha = paginas ? total >= paginas : actividad.hecha;
  } else {
    actividad.apuntado = total;
    actividad.hecha = total > 0 && total >= minutos;
  }
  const lista = datos.actividades[hoy] ?? [];
  datos.actividades[hoy] = lista.includes(actividad) ? lista : [...lista, actividad];
  ponerPagina(datos, actividad);
  return actividad;
}

const libroDe = (datos, actividad) => datos.libros.find((uno) => actividad.clave === `libros:${uno.id}`);

/** Página en la que se empezó hoy. `sumadas` son las que ha avanzado ya esta actividad. */
const paginaInicial = (datos, actividad) => Math.max(0, libroDe(datos, actividad).paginaActual - (actividad.sumadas ?? 0));

/** Si se ha llegado a la última página. */
export const estaAcabado = ({ paginasTotales, paginaActual }) => paginasTotales > 0 && paginaActual >= paginasTotales;

/** «Voy por la página…». Cuenta como leído hoy lo que se avanza. Devuelve cuántas páginas cuenta. */
export function irAPagina(datos, hoy, id, pagina) {
  const actividad = actividadDe(datos, hoy, "libros", id);
  const libro = libroDe(datos, actividad);
  if (!Number.isInteger(pagina) || pagina < 0 || pagina > (libro.paginasTotales || 20_000)) throw new Error("Esa página no existe.");
  const leidas = pagina - paginaInicial(datos, actividad);
  if (leidas >= 0 && pagina - libro.paginaActual <= SALTO_MAXIMO) {
    return paginasLeidas(apuntar(datos, hoy, "libros", id, leidas));
  }
  // Una corrección: se queda en esa página y lo de hoy vuelve a cero.
  if (datos.actividades[hoy]?.includes(actividad)) Object.assign(actividad, { hecha: false, leidas: 0, sumadas: 0 });
  libro.paginaActual = pagina;
  return 0;
}

/** Marca o desmarca una actividad entera. */
export function marcarActividad(datos, actividad, hecha) {
  actividad.hecha = hecha;
  if (!hecha) {
    // Lo apuntado a medias se conserva; si ya llegaba al total, desmarcar lo quita.
    if ((actividad.apuntado ?? 0) >= actividad.minutos) actividad.apuntado = 0;
    if ((actividad.leidas ?? 0) >= (actividad.paginas ?? 0)) actividad.leidas = 0;
  }
  ponerPagina(datos, actividad);
}

/** Avanza la página actual del libro. `sumadas` recuerda cuántas, para no sumarlas otra vez. */
function ponerPagina(datos, actividad) {
  if (actividad.modulo !== "libros" || !libroDe(datos, actividad)) return;
  const libro = libroDe(datos, actividad);
  const antes = paginaInicial(datos, actividad);
  const despues = antes + paginasLeidas(actividad);
  libro.paginaActual = libro.paginasTotales ? Math.max(antes, Math.min(libro.paginasTotales, despues)) : despues;
  actividad.sumadas = libro.paginaActual - antes;
}

/** Horas de un proyecto: las de su objetivo se cuentan aparte. */
export const minutosDeProyecto = (datos, id) =>
  Object.values(datos.actividades)
    .flat()
    .filter((actividad) => actividad.clave === `proyectos:${id}`)
    .reduce((suma, actividad) => suma + minutosHechosDe(actividad), 0);
