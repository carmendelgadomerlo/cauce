// La línea de «Mi dinero», dibujada con SVG al ancho que tenga: así sus letras miden lo mismo en el móvil.
import { crear, crearSvg } from "../dom.js";
import { calcularEje, formatearEuros } from "../plan/dinero.js";
import { deClave } from "../plan/fechas.js";
import { diasHasta, sumarMeses } from "../plan/renovaciones.js";
import { formatearFecha } from "./comunes.js";

const ALTO = 190; // De la zona de la línea, sin los nombres de arriba ni los meses de abajo.
const ANCHO_INICIAL = 560;
const LETRA = 7.6; // Lo que ocupa de media una letra, para saber qué cabe.
const PIE = 26;
const FILA = 20; // Alto de cada fila de nombres.
const FILAS_MAXIMAS = 3;
const NOMBRE_MAXIMO = 20;

const mesCorto = new Intl.DateTimeFormat("es-ES", { month: "short" });
const redondo = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: "always" });
const millones = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });

/** Importe del eje, lo más corto posible. */
function textoEje(centimos, paso) {
  if (paso < 100) return formatearEuros(centimos);
  const signo = centimos < 0 ? "−" : "";
  const euros = Math.abs(centimos) / 100;
  return paso >= 100 * 10_000 && euros >= 1e6 ? `${signo}${millones.format(euros / 1e6)} M€` : `${signo}${redondo.format(euros)} €`;
}

const recortar = (texto) => (texto.length > NOMBRE_MAXIMO ? `${texto.slice(0, NOMBRE_MAXIMO - 1).trim()}…` : texto);
const textoMarca = ({ nuevas, cerradas }) => [...nuevas.map((nombre) => `Nueva: ${recortar(nombre)}`), ...cerradas.map((nombre) => `Cerrada: ${recortar(nombre)}`)];

/**
 * `serie`: ver `calcularSerie`. Con `visibles` en falso, la forma de la línea se ve, pero no va ningún importe.
 */
export function crearGrafica(serie, visibles) {
  const eje = calcularEje(serie.map(({ total }) => total));
  const caja = crear("div", { class: "grafica" });
  const aviso = crear("p", { class: "grafica__aviso", "aria-hidden": "true" });
  aviso.hidden = true;
  let anchoActual = 0;
  const pintar = (ancho) => {
    if (Math.abs(ancho - anchoActual) < 1) return;
    anchoActual = ancho;
    aviso.hidden = true;
    caja.replaceChildren(dibujar(serie, eje, visibles, ancho, aviso), aviso);
  };
  pintar(ANCHO_INICIAL);
  if (globalThis.ResizeObserver) new ResizeObserver(([{ contentRect }]) => contentRect.width > 0 && pintar(contentRect.width)).observe(caja);
  return crear(
    "div",
    {},
    caja,
    eje.desdeCero ? "" : crear("p", { class: "texto-suave" }, "El eje no empieza en cero, así que los cambios parecen más grandes de lo que son."),
  );
}

function dibujar(serie, { minimo, maximo, marcas, desdeCero }, visibles, ancho, aviso) {
  const primero = serie[0].dia;
  const dias = diasHasta(serie.at(-1).dia, primero);
  const textos = visibles ? marcas.map((marca) => textoEje(marca, marcas[1] - marcas[0])) : [];
  const izquierda = visibles ? Math.ceil(Math.max(...textos.map(({ length }) => length)) * LETRA) + (textos[0].includes("M") ? 16 : 8) : 10;
  const derecha = ancho - 12;
  const x = (dia) => izquierda + (diasHasta(dia, primero) / dias) * (derecha - izquierda);

  const nombres = colocarNombres(serie, x, ancho);
  const arriba = 12 + nombres.filas * FILA;
  const abajo = arriba + ALTO;
  const y = (total) => abajo - ((total - minimo) / (maximo - minimo)) * ALTO;
  const puntos = serie.map((punto) => ({ ...punto, x: x(punto.dia), y: y(punto.total) }));
  const trazo = puntos.map((punto, indice) => `${indice ? "L" : "M"}${punto.x.toFixed(1)} ${punto.y.toFixed(1)}`).join("");
  const suelo = y(desdeCero ? 0 : minimo).toFixed(1);
  const ultimo = puntos.at(-1);

  const guia = crearSvg("line", { class: "grafica__guia", x1: 0, x2: 0, y1: arriba, y2: abajo, visibility: "hidden" });
  const punto = crearSvg("circle", { class: "grafica__punto", r: 4.5, visibility: "hidden" });
  const dibujo = crearSvg(
    "svg",
    { class: "grafica__dibujo", viewBox: `0 0 ${ancho} ${abajo + PIE}`, width: ancho, height: abajo + PIE, role: "img", "aria-label": describir(serie) },
    crearSvg(
      "defs",
      {},
      crearSvg("linearGradient", { id: "grafica-relleno", x1: 0, y1: 0, x2: 0, y2: 1 }, crearSvg("stop", { class: "grafica__arriba", offset: 0 }), crearSvg("stop", { class: "grafica__abajo", offset: 1 })),
    ),
    ...marcas.map((marca) => crearSvg("line", { class: marca === 0 ? "grafica__cero" : "grafica__linea-eje", x1: izquierda, x2: derecha, y1: y(marca), y2: y(marca) })),
    ...textos.map((texto, indice) => crearSvg("text", { x: izquierda - 8, y: y(marcas[indice]) + 5, "text-anchor": "end" }, texto)),
    ...crearMeses(primero, serie.at(-1).dia, x, izquierda, derecha).map(({ sitio, texto }) => crearSvg("text", { x: sitio, y: abajo + PIE - 4, "text-anchor": "middle" }, texto)),
    crearSvg("path", { fill: "url(#grafica-relleno)", d: `${trazo}L${ultimo.x.toFixed(1)} ${suelo}L${puntos[0].x.toFixed(1)} ${suelo}Z` }),
    ...nombres.sitios.flatMap(({ dia, texto, desde, fila }) => {
      const suyo = puntos.find((uno) => uno.dia === dia);
      return [
        crearSvg("line", { class: "grafica__marca", x1: suyo.x, x2: suyo.x, y1: fila * FILA + 20, y2: suyo.y }),
        crearSvg("text", { class: "grafica__nombre", x: desde, y: fila * FILA + 15 }, texto),
      ];
    }),
    crearSvg("path", { class: "grafica__linea", d: trazo }),
    ...puntos.filter((uno) => textoMarca(uno).length).map((uno) => crearSvg("circle", { class: "grafica__punto", cx: uno.x, cy: uno.y, r: 4 })),
    guia,
    punto,
    crearSvg("circle", { class: "grafica__ultimo", cx: ultimo.x, cy: ultimo.y, r: 6 }),
  );

  const senalar = ({ clientX }) => {
    const caja = dibujo.getBoundingClientRect();
    const raton = clientX - caja.left;
    const cerca = puntos.reduce((mejor, uno) => (Math.abs(uno.x - raton) < Math.abs(mejor.x - raton) ? uno : mejor));
    for (const [nombre, valor] of [["x1", cerca.x], ["x2", cerca.x]]) guia.setAttribute(nombre, valor);
    punto.setAttribute("cx", cerca.x);
    punto.setAttribute("cy", cerca.y);
    for (const uno of [guia, punto]) uno.setAttribute("visibility", "visible");
    aviso.replaceChildren(
      ...(visibles ? [crear("strong", {}, formatearEuros(cerca.total))] : []),
      crear("span", {}, formatearFecha(cerca.dia)),
      ...textoMarca(cerca).map((texto) => crear("span", {}, texto)),
    );
    aviso.hidden = false;
    aviso.style.setProperty("--x", `${Math.min(Math.max(cerca.x, 85), ancho - 85)}px`);
    aviso.style.setProperty("--y", `${cerca.y}px`);
  };
  const soltar = () => {
    aviso.hidden = true;
    for (const uno of [guia, punto]) uno.setAttribute("visibility", "hidden");
  };
  dibujo.addEventListener("pointermove", senalar);
  dibujo.addEventListener("pointerdown", senalar);
  dibujo.addEventListener("pointerleave", soltar);
  return dibujo;
}

/** Pone cada nombre encima de su punto, en la primera fila donde no pise a otro. Los que no caben van en la tabla. */
function colocarNombres(serie, x, ancho) {
  const ocupado = [];
  const sitios = [];
  for (const punto of serie) {
    for (const texto of textoMarca(punto)) {
      const largo = Math.min(ancho, texto.length * LETRA);
      const desde = Math.max(0, Math.min(x(punto.dia) - largo / 2, ancho - largo));
      const fila = Array.from({ length: FILAS_MAXIMAS }, (_, indice) => indice).find((una) => !(ocupado[una] > desde));
      if (fila === undefined) continue;
      ocupado[fila] = desde + largo + 10;
      sitios.push({ dia: punto.dia, texto, desde, fila });
    }
  }
  return { sitios, filas: ocupado.length };
}

/** Los meses del pie: el día 1 de cada uno, sin que se junten. En enero va también el año. */
function crearMeses(primero, ultimo, x, izquierda, derecha) {
  const meses = [];
  for (let dia = sumarMeses(primero, primero.endsWith("-01") ? 0 : 1, 1); dia <= ultimo; dia = sumarMeses(dia, 1)) meses.push(dia);
  // En menos de un mes puede no haber ningún día 1: entonces, los dos extremos.
  if (meses.length < 2) {
    return [primero, ultimo].map((dia, indice) => ({ sitio: indice ? derecha - 18 : izquierda + 18, texto: `${Number(dia.slice(8))} ${mesCorto.format(deClave(dia))}` }));
  }
  const cabe = Math.max(1, Math.floor((derecha - izquierda) / 46));
  const cada = [1, 2, 3, 6, 12, 24, 60, 120].find((una) => meses.length / una <= cabe) ?? 240;
  return meses
    .filter((dia) => (Number(dia.slice(0, 4)) * 12 + Number(dia.slice(5, 7)) - 1) % cada === 0)
    .map((dia) => ({ sitio: Math.min(Math.max(x(dia), izquierda + 16), derecha - 8), texto: dia.slice(5, 7) === "01" ? dia.slice(0, 4) : mesCorto.format(deClave(dia)).replace(".", "") }));
}

const describir = (serie) => `Línea con ${serie.length} datos, del ${formatearFecha(serie[0].dia)} al ${formatearFecha(serie.at(-1).dia)}. Están también en la tabla de debajo.`;
