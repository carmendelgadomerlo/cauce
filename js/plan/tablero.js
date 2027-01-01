// «Mi tablero»: los deseos de cada año y de cada semestre, que se ven como un collage. Sin DOM ni red.
// `datos.tablero` = { "2026": { semilla, piezas }, "2026-2": { … } }
// `semilla` decide la composición: con la misma, el collage sale siempre igual. Ver js/plan/collage.js.
// Cada pieza es { id, tipo, texto, etiqueta, foto, objetivoId }. `texto` es el deseo, tal como se escribió, y
// `etiqueta`, el nombre corto de la cinta.
// - tipo "foto": con dibujo o imagen. `foto` es el id de un dibujo de js/modulos/metas.js, de una imagen
//   propia o, en piezas de antes, de una lámina suelta.
// - tipo "texto": el deseo escrito sobre una pintura. `foto` es la lámina de js/modulos/laminas.js, o null
//   para que la ponga la composición.
export const PIEZAS_MAXIMAS = 12;
export const PIEZAS_POR_PAGINA = 6;
export const TEXTO_MAXIMO = 120; // Como el título de un objetivo, que se puede copiar.
export const SEMILLA_MAXIMA = 999999;

export const crearTablero = () => ({ semilla: 0, piezas: [] });
export const esSemilla = (valor) => Number.isInteger(valor) && valor >= 0 && valor <= SEMILLA_MAXIMA;
export const otraSemilla = (semilla) => (semilla + 1) % (SEMILLA_MAXIMA + 1);

/** Un deseo por línea, sin las vacías. */
export const separarDeseos = (texto) => texto.split("\n").map((linea) => linea.trim()).filter(Boolean);

/** Cuántos deseos se pueden escribir: seis, o los que ya haya si el tablero es de antes y tiene más. */
export const deseosMaximos = (piezas) => Math.max(PIEZAS_POR_PAGINA, piezas.filter(({ texto }) => texto).length);

/**
 * Compara lo escrito con las piezas que hay. Las que siguen escritas igual se conservan enteras, con su dibujo,
 * su etiqueta y su objetivo. `orden`: piezas y, en los deseos nuevos, su texto. Las imágenes sin texto no salen
 * en el cuadro de escribir, así que se quedan, al final.
 */
export function repartirDeseos(piezas, deseos) {
  const libres = piezas.filter(({ texto }) => texto);
  const orden = deseos.map((deseo) => {
    const sitio = libres.findIndex(({ texto }) => texto === deseo);
    return sitio < 0 ? deseo : libres.splice(sitio, 1)[0];
  });
  return { orden: [...orden, ...piezas.filter(({ texto }) => !texto)], quitadas: libres };
}

export const esClaveTablero = (clave) => /^\d{4}(-[12])?$/.test(clave);

/** Año y semestre de un día: { anual: "2026", semestral: "2026-2" }. */
export function clavesDe(hoy) {
  const [anio, mes] = hoy.split("-");
  return { anual: anio, semestral: `${anio}-${Number(mes) > 6 ? 2 : 1}` };
}

/** «2026» o «Segundo semestre de 2026». */
export function nombreTablero(clave) {
  const [anio, semestre] = clave.split("-");
  return semestre ? `${semestre === "1" ? "Primer" : "Segundo"} semestre de ${anio}` : anio;
}

/** El tablero del periodo que viene, que se puede empezar en diciembre. El resto del año, null. */
export function claveSiguiente(periodo, hoy) {
  const [anio, mes] = hoy.split("-");
  if (mes !== "12") return null;
  return periodo === "anual" ? String(Number(anio) + 1) : `${Number(anio) + 1}-1`;
}

/** Tableros de antes que tienen algo, del más reciente al más antiguo. */
export function clavesAnteriores(tablero, periodo, hoy) {
  const actual = clavesDe(hoy)[periodo];
  return Object.keys(tablero)
    .filter((clave) => clave.length === actual.length && clave < actual && tablero[clave].piezas.length)
    .sort()
    .reverse();
}

/** Si una imagen es de la app y no de la persona. Las propias llevan un id al azar, que nunca empieza así. */
export const esDeLaApp = (foto) => /^(cuadro|lamina|meta)-/.test(foto ?? "");

/** Imágenes propias que usan los datos: las del tablero y las portadas de los libros. */
export const fotosUsadas = ({ tablero, libros }) =>
  [...Object.values(tablero).flatMap(({ piezas }) => piezas), ...libros].map(({ foto }) => foto).filter((foto) => foto && !esDeLaApp(foto));
