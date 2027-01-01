// «Mi tablero»: las metas de cada año y de cada semestre. Sin DOM ni red.
// `datos.tablero` = { "2026": { plantilla, piezas }, "2026-2": { … } }
// Cada pieza es { id, tipo, texto, foto, objetivoId }:
// - tipo "foto": una meta o una imagen. `foto` es el id de un dibujo de js/modulos/metas.js, de una imagen
//   propia o, en piezas de antes, de una lámina suelta.
// - tipo "texto": una frase. `foto` es la lámina de js/modulos/laminas.js que lleva de fondo, o null.
export const PIEZAS_MAXIMAS = 12;
export const TEXTO_MAXIMO = 120; // Como el título de un objetivo, que se puede copiar.
export const PLANTILLAS = [
  { id: "cuadricula", nombre: "Cuadrícula" },
  { id: "destacada", nombre: "Una grande" },
];

export const crearTablero = () => ({ plantilla: PLANTILLAS[0].id, piezas: [] });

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
