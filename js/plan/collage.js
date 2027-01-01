// Cómo se coloca el collage de «Mi tablero»: qué va en cada sitio, los papeles rasgados, las cintas y los
// adornos. Sin DOM ni red: js/pantallas/collage.js dibuja la escena, igual en pantalla y en la imagen.
// Con la misma semilla y las mismas piezas sale siempre lo mismo: por eso todo el azar sale de `crearAzar`, se
// piden siempre los mismos números haya lo que haya en cada hueco, y las listas de aquí no se reordenan.
import { PIEZAS_POR_PAGINA } from "./tablero.js";

export const ANCHO = 1600;
export const ALTO = 2000;

// Seis huecos por composición: [izquierda, arriba, ancho, alto], en tanto por ciento.
export const COMPOSICIONES = [
  [[2, 2, 46, 38], [49, 1, 49, 36], [1, 39, 40, 31], [60, 38, 39, 31], [2, 68, 50, 31], [49, 67, 49, 32]],
  [[1, 1, 58, 36], [57, 3, 42, 37], [1, 37, 38, 34], [61, 40, 38, 30], [1, 69, 44, 30], [43, 65, 56, 34]],
  [[2, 3, 40, 38], [41, 1, 58, 37], [1, 41, 37, 29], [62, 38, 37, 34], [1, 67, 58, 32], [57, 70, 42, 29]],
  [[1, 2, 47, 37], [47, 1, 52, 38], [2, 38, 37, 30], [60, 39, 39, 32], [1, 66, 54, 33], [53, 69, 46, 30]],
  [[2, 1, 53, 37], [53, 2, 46, 38], [1, 38, 39, 33], [62, 40, 37, 29], [2, 69, 43, 30], [43, 67, 56, 32]],
  [[1, 3, 44, 37], [44, 1, 55, 37], [2, 39, 38, 32], [61, 38, 38, 32], [1, 69, 51, 30], [50, 68, 49, 31]],
];
// Los deseos llenan antes las esquinas; los dos huecos del centro, que tapa un poco la nota, al final.
const ORDEN_HUECOS = [0, 1, 4, 5, 2, 3];
const NOTA = [33, 38.5, 35, 22];
// La nota con sus adornos: aquí no se escribe ningún deseo. [izquierda, arriba, derecha, abajo]
const CENTRO = [28, 34, 75, 71];
const MARGEN = 3;

// Pinturas del fondo y de los huecos que sobran.
const FONDOS = ["cuadro-07", "cuadro-05", "cuadro-10", "cuadro-06", "cuadro-04"];
const RELLENOS = [
  "cuadro-05", "lamina-mar-2", "cuadro-07", "lamina-naturaleza-1", "cuadro-06", "lamina-descanso-2", "cuadro-04",
  "lamina-viajes-2", "cuadro-10", "lamina-salud-1", "cuadro-08", "lamina-descanso-1",
];

/** Números entre 0 y 1 que dependen solo de la semilla. */
function crearAzar(semilla) {
  let valor = (semilla % 1000000) * 2003 + 7;
  const azar = () => (valor = (valor * 16807) % 2147483647) / 2147483647;
  for (let vuelta = 0; vuelta < 4; vuelta += 1) azar(); // Los primeros se parecen entre semillas seguidas.
  return azar;
}

/** Borde de papel rasgado: puntos en tanto por uno de su caja. `cuanto`: lo más que se mete hacia dentro. */
function rasgar(azar, cuanto) {
  const PARTES = 16;
  const lado = Array.from({ length: PARTES }, (_, parte) => parte / PARTES);
  const mella = () => (azar() * cuanto) / 100;
  return [
    ...lado.map((parte) => [parte, mella()]),
    ...lado.map((parte) => [1 - mella(), parte]),
    ...lado.map((parte) => [1 - parte, 1 - mella()]),
    ...lado.map((parte) => [mella(), 1 - parte]),
  ];
}

const aUnidades = ([x, y, ancho, alto]) => ({ x: (x * ANCHO) / 100, y: (y * ALTO) / 100, ancho: (ancho * ANCHO) / 100, alto: (alto * ALTO) / 100 });

/**
 * La mayor parte del hueco que no tapan la nota, los adornos ni los trozos que van encima, para que el texto se
 * lea entero. `encima`: los huecos que se ponen después.
 */
export function sitioLibre([x, y, ancho, alto], encima = []) {
  const [izquierda, arriba, derecha] = [x + MARGEN, y + MARGEN, x + ancho - MARGEN];
  const debajo = encima.filter((otro) => otro[1] > y + alto / 2 && otro[0] < derecha && otro[0] + otro[2] > izquierda).map((otro) => otro[1]);
  const abajo = Math.min(y + alto - MARGEN, ...debajo.map((borde) => borde - 1.5));
  const [cIzquierda, cArriba, cDerecha, cAbajo] = CENTRO;
  const tapado = izquierda < cDerecha && derecha > cIzquierda && arriba < cAbajo && abajo > cArriba;
  const partes = tapado
    ? [[izquierda, arriba, cIzquierda, abajo], [cDerecha, arriba, derecha, abajo], [izquierda, arriba, derecha, cArriba], [izquierda, cAbajo, derecha, abajo]]
    : [[izquierda, arriba, derecha, abajo]];
  const medida = ([a, b, c, d]) => Math.max(0, c - a) * Math.max(0, d - b);
  const [a, b, c, d] = partes.sort((una, otra) => medida(otra) - medida(una))[0];
  return [a, b, c - a, d - b];
}

/** Una página del collage, en unidades de 1600 × 2000. `piezas`: hasta seis. */
function crearEscena(semilla, piezas) {
  const azar = crearAzar(semilla);
  const huecos = COMPOSICIONES[semilla % COMPOSICIONES.length];
  const primero = Math.floor(azar() * RELLENOS.length);
  const trozos = huecos.map((hueco, sitio) => {
    const giro = azar() * 5 - 2.5;
    return {
      ...aUnidades(hueco),
      giro,
      papel: rasgar(azar, 1.6),
      imagen: rasgar(azar, 1.1),
      // La cinta va al lado contrario del centro, arriba o, en la mitad de abajo, en el borde inferior.
      cinta: { aLaDerecha: sitio % 2 === 1, abajo: hueco[1] > 50, giro: azar() * 8 - 4 },
      relleno: { id: RELLENOS[(primero + sitio) % RELLENOS.length], x: azar(), y: azar() },
      texto: aUnidades(sitioLibre(hueco, huecos.slice(sitio + 1))),
      pieza: piezas[ORDEN_HUECOS.indexOf(sitio)] ?? null,
    };
  });
  return { fondo: FONDOS[semilla % FONDOS.length], trozos, nota: { ...aUnidades(NOTA), giro: -2, papel: rasgar(azar, 2.5) } };
}

/** Las páginas del collage: una o, con más de seis piezas, dos. Cada una con otra composición. */
export function crearPaginas({ semilla, piezas }) {
  const cuantas = Math.max(1, Math.ceil(piezas.length / PIEZAS_POR_PAGINA));
  return Array.from({ length: cuantas }, (_, pagina) => crearEscena(semilla + pagina * 2, piezas.slice(pagina * PIEZAS_POR_PAGINA, (pagina + 1) * PIEZAS_POR_PAGINA)));
}
