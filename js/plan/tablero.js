// «Mi tablero»: un collage por año y otro por semestre. Sin DOM ni red.
// `datos.tablero` = { "2026": { plantilla, piezas }, "2026-2": { … } }
// Cada pieza es { id, tipo: "foto" o "texto", texto, foto, objetivoId }. `foto` es el id de la imagen:
// una lámina de js/modulos/laminas.js, una creada con IA o una foto de cuando se podían añadir.
export const PIEZAS_MAXIMAS = 12;
export const TEXTO_MAXIMO = 90;
export const PLANTILLAS = [
  { id: "mosaico", nombre: "Mosaico" },
  { id: "destacada", nombre: "Una grande" },
  { id: "cuadricula", nombre: "Cuadrícula" },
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

/** Tableros de antes que tienen algo, del más reciente al más antiguo. */
export function clavesAnteriores(tablero, periodo, hoy) {
  const actual = clavesDe(hoy)[periodo];
  return Object.keys(tablero)
    .filter((clave) => clave.length === actual.length && clave < actual && tablero[clave].piezas.length)
    .sort()
    .reverse();
}

const PREFIJO_CUADRO = "cuadro-";
/** Mes del cuadro de Monet que hace de lámina, o null si es una imagen propia. */
export const cuadroDe = (foto) => (foto?.startsWith(PREFIJO_CUADRO) ? foto.slice(PREFIJO_CUADRO.length) : null);

/** Imágenes propias que usan los datos: las del tablero y las portadas de los libros. */
export const fotosUsadas = ({ tablero, libros }) =>
  [...Object.values(tablero).flatMap(({ piezas }) => piezas), ...libros].map(({ foto }) => foto).filter((foto) => foto && !cuadroDe(foto));

export const ESCENA_MAXIMA = 300;
/** Descripción para un generador de imágenes. Solo lleva lo que la persona ha escrito, siempre con el mismo estilo. */
export function describirEscena(escena) {
  const limpia = escena.trim().replace(/\s+/g, " ").replace(/[.\s]+$/, "");
  if (!limpia) return "";
  return [
    `Ilustración en acuarela suave de esta escena: ${limpia}.`,
    "Trazos sueltos, bordes difuminados y textura de papel.",
    "Colores: ciruela, coral, azul grisáceo, verde hoja y amarillo girasol, sobre fondo crema.",
    "Si hay personas, de espaldas o sin rasgos en la cara, sin parecido con nadie real.",
    "Sin texto, letras, números, logotipos ni marcos. Luz cálida y ambiente tranquilo. Formato horizontal.",
  ].join(" ");
}
