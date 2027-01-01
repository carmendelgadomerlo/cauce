// Dibuja el collage en un lienzo. El mismo dibujo es el de la pantalla y el de la imagen que se descarga.
// Los dibujos de metas ya vienen en acuarela (assets/metas/acuarela/): no se usan filtros del navegador.
import { crear } from "../dom.js";
import { buscarLamina } from "../modulos/laminas.js";
import { buscarDibujo } from "../modulos/metas.js";
import { ALTO, ANCHO } from "../plan/collage.js";
import { cargarFoto, textoFalta } from "./fotos.js";

const CIEN = ANCHO / 100; // Uno por ciento del ancho: la medida de las letras y de los adornos.
const PAPEL = "#fffaf0";
const TINTA = "#3b3147";
const FUENTE = "Jost, sans-serif";
const FUENTE_TITULO = "Italiana, serif";

const aRadianes = (grados) => (grados * Math.PI) / 180;

/**
 * Lienzo con una página. `titulo`: las líneas pequeñas de la nota. Devuelve el nodo y `listo`, una promesa que
 * se cumple cuando está dibujado. Sin lienzo disponible queda vacío: los deseos también están escritos aparte.
 */
export function crearLienzo(almacen, escena, titulo, { ancho = ANCHO, clase = "" } = {}) {
  const nodo = crear("canvas", { class: `collage__lienzo ${clase}`, width: ancho, height: (ancho * ALTO) / ANCHO, "aria-hidden": "true" });
  const pincel = nodo.getContext?.("2d");
  const listo = pincel ? dibujar(almacen, pincel, escena, titulo, ancho / ANCHO) : Promise.resolve();
  return { nodo, listo };
}

async function dibujar(almacen, pincel, escena, titulo, escala) {
  const fotos = new Map();
  fotos.textoFalta = textoFalta(almacen);
  const pedir = async (id) => fotos.set(id, await cargarImagen(almacen, id));
  const ids = [escena.fondo, ...escena.trozos.flatMap(({ pieza, relleno }) => [relleno.id, pieza?.foto].filter(Boolean))];
  await Promise.all([...new Set(ids)].map(pedir).concat(cargarLetras()));
  pincel.setTransform(escala, 0, 0, escala, 0, 0);
  ponerImagen(pincel, fotos.get(escena.fondo), { x: 0, y: 0, ancho: ANCHO, alto: ALTO });
  pincel.fillStyle = "rgb(243 235 220 / 0.5)";
  pincel.fillRect(0, 0, ANCHO, ALTO);
  // Primero los huecos sin deseo, para que queden debajo.
  const trozos = escena.trozos.toSorted((uno, otro) => Boolean(uno.pieza) - Boolean(otro.pieza));
  for (const trozo of trozos) ponerTrozo(pincel, trozo, fotos, escala);
  ponerNota(pincel, escena.nota, titulo, escala);
  for (const adorno of ADORNOS) ponerAdorno(pincel, adorno, escala);
}

const cargarLetras = () =>
  Promise.all([`700 40px ${FUENTE}`, `400 40px ${FUENTE_TITULO}`].map((letra) => document.fonts?.load(letra))).catch(() => {});

/** La imagen ya descargada, o null si no está. */
async function cargarImagen(almacen, id) {
  const dibujo = buscarDibujo(id);
  const direccion = dibujo ? dibujo.acuarela : (buscarLamina(id)?.ruta ?? (await cargarFoto(almacen, id)));
  if (!direccion) return null;
  const imagen = new Image();
  imagen.src = direccion;
  return imagen.decode().then(() => imagen, () => null);
}

// --- Las partes

/** Deja el pincel en una caja girada sobre su centro: dentro, la esquina de arriba a la izquierda es 0, 0. */
function enCaja(pincel, { x, y, ancho, alto, giro = 0 }, pintar) {
  pincel.save();
  pincel.translate(x + ancho / 2, y + alto / 2);
  pincel.rotate(aRadianes(giro));
  pincel.translate(-ancho / 2, -alto / 2);
  pintar();
  pincel.restore();
}

/** Las sombras no siguen la escala del lienzo, así que se calculan con ella. */
function ponerSombra(pincel, escala, { baja, difusa, color }) {
  pincel.shadowColor = color;
  pincel.shadowOffsetY = baja * escala;
  pincel.shadowBlur = difusa * escala;
}

function trazar(pincel, puntos, { x = 0, y = 0, ancho, alto }) {
  pincel.beginPath();
  for (const [a, b] of puntos) pincel.lineTo(x + a * ancho, y + b * alto);
  pincel.closePath();
}

/** Cubre una caja con la imagen, sin deformarla. `x` e `y`, de 0 a 1: qué parte se ve. */
function ponerImagen(pincel, imagen, caja, { x = 0.5, y = 0.5, aumento = 1 } = {}) {
  if (!imagen) {
    pincel.fillStyle = "#ebe4f0";
    pincel.fillRect(caja.x, caja.y, caja.ancho, caja.alto);
    return;
  }
  const escala = Math.max(caja.ancho / imagen.naturalWidth, caja.alto / imagen.naturalHeight) * aumento;
  const [ancho, alto] = [caja.ancho / escala, caja.alto / escala];
  pincel.drawImage(imagen, (imagen.naturalWidth - ancho) * x, (imagen.naturalHeight - alto) * y, ancho, alto, caja.x, caja.y, caja.ancho, caja.alto);
}

function ponerPapel(pincel, { ancho, alto, papel }, escala) {
  pincel.save();
  ponerSombra(pincel, escala, { baja: 8, difusa: 28, color: "rgb(42 33 52 / 0.38)" });
  trazar(pincel, papel, { ancho, alto });
  pincel.fillStyle = PAPEL;
  pincel.fill();
  pincel.restore();
}

function ponerTrozo(pincel, trozo, fotos, escala) {
  const { ancho, alto, pieza, relleno, cinta } = trozo;
  const borde = 0.022;
  const dentro = { x: ancho * borde, y: alto * borde, ancho: ancho * (1 - 2 * borde), alto: alto * (1 - 2 * borde) };
  const propia = pieza?.foto ? fotos.get(pieza.foto) : null;
  const falta = Boolean(pieza?.foto) && !propia;
  const escrito = falta ? fotos.textoFalta : pieza?.tipo === "texto" ? pieza.texto : "";
  enCaja(pincel, trozo, () => {
    ponerPapel(pincel, trozo, escala);
    pincel.save();
    trazar(pincel, trozo.imagen, dentro);
    pincel.clip();
    if (propia) ponerImagen(pincel, propia, dentro, { y: buscarLamina(pieza.foto) ? 0.25 : 0.5 });
    else ponerImagen(pincel, fotos.get(relleno.id), dentro, { x: relleno.x, y: relleno.y, aumento: 1.4 });
    if (escrito) {
      const { x, y, ancho: suAncho, alto: suAlto } = trozo.texto;
      escribirDeseo(pincel, pieza.conseguida && !falta ? `✓ ${escrito}` : escrito, { x: x - trozo.x, y: y - trozo.y, ancho: suAncho, alto: suAlto }, trozo.imagen, escala);
    }
    pincel.restore();
    if (pieza?.etiqueta) ponerCinta(pincel, pieza.conseguida ? `✓ ${pieza.etiqueta}` : pieza.etiqueta, trozo, cinta, escala);
  });
}

/** Reparte el texto en líneas que caben en `ancho`. Una palabra más larga se parte. */
function partirLineas(pincel, texto, ancho) {
  const lineas = [""];
  for (const palabra of texto.split(/\s+/)) {
    const junta = lineas.at(-1) ? `${lineas.at(-1)} ${palabra}` : palabra;
    if (pincel.measureText(junta).width <= ancho) {
      lineas[lineas.length - 1] = junta;
      continue;
    }
    if (lineas.at(-1)) lineas.push("");
    for (const letra of palabra) {
      if (lineas.at(-1) && pincel.measureText(lineas.at(-1) + letra).width > ancho) lineas.push("");
      lineas[lineas.length - 1] += letra;
    }
  }
  return lineas;
}

/**
 * El deseo entero en un papel rasgado sobre la pintura, con la letra más grande que cabe sin partir palabras.
 * La caja es lo que no tapa la nota.
 */
function escribirDeseo(pincel, texto, { x, y, ancho: suAncho, alto: suAlto }, borde, escala) {
  const MARGEN = 1.8 * CIEN;
  const [ancho, alto] = [suAncho - 2 * MARGEN, suAlto - 2 * MARGEN];
  const MAYOR = 92;
  const MENOR = 30;
  let cuerpo = MAYOR;
  let lineas;
  for (; ; cuerpo -= 4) {
    pincel.font = cuerpo > 56 ? `400 ${cuerpo}px ${FUENTE_TITULO}` : `700 ${cuerpo}px ${FUENTE}`;
    lineas = partirLineas(pincel, texto, ancho);
    const entera = texto.split(/\s+/).every((palabra) => pincel.measureText(palabra).width <= ancho);
    if (cuerpo <= MENOR || (entera && lineas.length * cuerpo * 1.18 <= alto)) break;
  }
  const papel = { ancho: Math.max(...lineas.map((linea) => pincel.measureText(linea).width)) + 2 * MARGEN, alto: lineas.length * cuerpo * 1.18 + 2 * MARGEN };
  pincel.save();
  pincel.translate(x + (suAncho - papel.ancho) / 2, y + (suAlto - papel.alto) / 2);
  ponerPapel(pincel, { ...papel, papel: borde }, escala);
  pincel.restore();
  pincel.fillStyle = TINTA;
  pincel.textAlign = "center";
  pincel.textBaseline = "middle";
  const arriba = y + suAlto / 2 - ((lineas.length - 1) * cuerpo * 1.18) / 2;
  lineas.forEach((linea, indice) => pincel.fillText(linea, x + suAncho / 2, arriba + indice * cuerpo * 1.18));
}

// El corte de la cinta, en tanto por uno de su tamaño.
const CORTE = [[0, 0], [0.015, 0.2], [0, 0.4], [0.015, 0.62], [0, 0.82], [0.01, 1], [0.99, 1], [1, 0.8], [0.985, 0.6], [1, 0.38], [0.985, 0.18], [1, 0]];

function ponerCinta(pincel, texto, { ancho, alto }, { aLaDerecha, abajo, giro }, escala) {
  const cuerpo = 3.1 * CIEN;
  const renglon = cuerpo * 1.12;
  pincel.font = `800 ${cuerpo}px ${FUENTE}`;
  const lineas = partirLineas(pincel, texto, ancho * 0.8);
  const caja = { ancho: Math.max(...lineas.map((linea) => pincel.measureText(linea).width)) + 5.2 * CIEN, alto: lineas.length * renglon + 2 * CIEN };
  caja.x = aLaDerecha ? ancho * 0.93 - caja.ancho : ancho * 0.07;
  caja.y = abajo ? alto * 0.97 - caja.alto : alto * -0.01;
  enCaja(pincel, { ...caja, giro }, () => {
    pincel.save();
    ponerSombra(pincel, escala, { baja: 4, difusa: 8, color: "rgb(0 0 0 / 0.22)" });
    trazar(pincel, CORTE, { ancho: caja.ancho, alto: caja.alto });
    pincel.fillStyle = "rgb(240 214 150 / 0.95)";
    pincel.fill();
    pincel.restore();
    pincel.fillStyle = TINTA;
    pincel.textAlign = "center";
    pincel.textBaseline = "middle";
    lineas.forEach((linea, indice) => pincel.fillText(linea, caja.ancho / 2, CIEN + renglon * (indice + 0.52)));
  });
}

/** Letras separadas: `letterSpacing` no está en todos los navegadores. */
function escribirSeparado(pincel, texto, x, y, hueco) {
  const letras = [...texto];
  const anchos = letras.map((letra) => pincel.measureText(letra).width);
  let sitio = x - (anchos.reduce((suma, uno) => suma + uno, 0) + hueco * (letras.length - 1)) / 2;
  pincel.textAlign = "left";
  letras.forEach((letra, indice) => {
    pincel.fillText(letra, sitio, y);
    sitio += anchos[indice] + hueco;
  });
}

function ponerNota(pincel, nota, [periodo, detalle], escala) {
  const { ancho, alto, papel } = nota;
  enCaja(pincel, nota, () => {
    ponerPapel(pincel, nota, escala);
    pincel.save();
    trazar(pincel, papel, { ancho, alto });
    pincel.clip();
    pincel.fillStyle = "#c9b8d4";
    for (let y = 3.4 * CIEN; y < alto; y += 3.6 * CIEN) pincel.fillRect(0, y, ancho, 0.2 * CIEN);
    pincel.restore();
    const medio = ancho / 2;
    const arriba = alto / 2 - (detalle ? 7.4 : 5.6) * CIEN;
    pincel.textAlign = "center";
    pincel.textBaseline = "middle";
    pincel.fillStyle = TINTA;
    pincel.font = `400 ${7 * CIEN}px ${FUENTE_TITULO}`;
    ["Vision", "board"].forEach((linea, indice) => pincel.fillText(linea, medio, arriba + indice * 7 * CIEN));
    pincel.fillStyle = "#6b557d";
    pincel.font = `800 ${2.7 * CIEN}px ${FUENTE}`;
    escribirSeparado(pincel, periodo, medio, arriba + 12.6 * CIEN, 1.35 * CIEN);
    if (!detalle) return;
    pincel.font = `700 ${2.3 * CIEN}px ${FUENTE}`;
    escribirSeparado(pincel, detalle, medio, arriba + 15.9 * CIEN, 0.1 * CIEN);
  });
}

// --- Flor, corazón, rama y sello

const ovalo = (pincel, x, y, radioX, radioY, giro, color) => {
  pincel.beginPath();
  pincel.ellipse(x, y, radioX, radioY, aRadianes(giro), 0, 2 * Math.PI);
  pincel.fillStyle = color;
  pincel.fill();
};
const figura = (pincel, trazo, color) => {
  pincel.fillStyle = color;
  pincel.fill(new Path2D(trazo));
};

/** `x`, `y` y `ancho`, en tanto por ciento del collage; `medidas`, las del propio dibujo. */
const ADORNOS = [
  {
    x: 64, y: 33, ancho: 11, giro: 0, medidas: [60, 60],
    pintar: (pincel) => {
      pincel.globalAlpha = 0.9;
      for (let petalo = 0; petalo < 5; petalo += 1) {
        const giro = aRadianes(petalo * 72);
        ovalo(pincel, 30 + 15 * Math.sin(giro), 30 - 15 * Math.cos(giro), 10, 14, petalo * 72, "#d9785f");
      }
      pincel.globalAlpha = 1;
      ovalo(pincel, 30, 30, 6, 6, 0, "#e8a94a");
    },
  },
  { x: 28.5, y: 41, ancho: 9, giro: -14, medidas: [60, 56], pintar: (pincel) => figura(pincel, "M30 53C-14 25 10-8 30 13C50-8 74 25 30 53Z", "#c0644d") },
  {
    x: 31, y: 55, ancho: 10, giro: -24, medidas: [50, 90],
    pintar: (pincel) => {
      pincel.strokeStyle = "#4f6350";
      pincel.lineWidth = 2.5;
      pincel.stroke(new Path2D("M25 88C24 60 27 30 25 6"));
      [10, 24, 38, 52].forEach((y, indice) => {
        const impar = indice % 2 === 1;
        ovalo(pincel, impar ? 34 : 16, y + 6, 10, 5.5, impar ? -32 : 32, impar ? "#6b557d" : "#4f6350");
      });
    },
  },
  {
    x: 61, y: 56.5, ancho: 10.5, giro: 9, medidas: [64, 74],
    pintar: (pincel) => {
      figura(pincel, "M2 2h60v70H2z", PAPEL);
      pincel.strokeStyle = PAPEL;
      pincel.lineWidth = 4;
      pincel.setLineDash([4, 3]);
      pincel.strokeRect(2, 2, 60, 70);
      pincel.shadowColor = "transparent";
      figura(pincel, "M8 8h48v58H8z", "#a9bccb");
      ovalo(pincel, 42, 24, 8, 8, 0, "#e8a94a");
      figura(pincel, "M8 56L26 28L38 46L44 38L56 56V66H8z", "#6b557d");
    },
  },
];

function ponerAdorno(pincel, { x, y, ancho, giro, medidas: [suAncho, suAlto], pintar }, escala) {
  const tamano = (ancho * CIEN) / suAncho;
  enCaja(pincel, { x: x * CIEN, y: (y * ALTO) / 100, ancho: suAncho * tamano, alto: suAlto * tamano, giro }, () => {
    ponerSombra(pincel, escala, { baja: 5, difusa: 10, color: "rgb(0 0 0 / 0.26)" });
    pincel.scale(tamano, tamano);
    pintar(pincel);
  });
}
