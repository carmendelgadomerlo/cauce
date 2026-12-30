// El dibujo de la montaña. Lo que hay que contar se calcula en js/plan/montana.js.
import { crear, crearSvg } from "../dom.js";
import { crearTituloSeccion } from "./comunes.js";

const DURACION = 1000; // Milisegundos de subida, como mucho.
const SENDERO = "M122 236C180 226 260 222 268 200S180 176 206 156S290 150 280 126S252 112 270 98S302 82 304 60";
const CERCA = 30; // Distancia a una bandera desde la que la persona empieza a apartarse.
const PASO_ATRAS = 17;
const PERIODOS = { semestral: "semestre", anual: "año" };

const sinMovimiento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const suavizar = (parte) => 1 - (1 - parte) ** 3;
/** Hacia abajo: el 100 % solo sale cuando está todo. */
const porcentaje = ({ avance }) => Math.floor(avance * 100 + 1e-9);

/** «46 % del camino». */
const textoAvance = (montana) => (montana.avance >= 1 ? "Has llegado arriba" : `${porcentaje(montana)} % del camino`);

/** Sección de Inicio: la montaña del año, quieta. */
export function crearTuMontana({ montana }) {
  return crear(
    "section",
    { "aria-labelledby": "titulo-montana" },
    crearTituloSeccion("titulo-montana", "Tu montaña", { href: "#/vision/montana", texto: "Abrir" }),
    crear("div", { class: "tarjeta montana montana--mini" }, crearDibujo(montana, "anual"), ...crearTextos(montana, "anual")),
  );
}

/** La montaña de un periodo. Al insertarla, la persona sube desde donde se vio por última vez. */
export function crearMontana(montana, periodo, alPulsarGrupo) {
  const figura = crear("figure", { class: "tarjeta montana" }, crearDibujo(montana, periodo, { alPulsarGrupo, desde: montana.desde }));
  const pie = crear("figcaption", {}, ...crearTextos(montana, periodo));
  if (montana.esMasLarga) pie.append(crear("p", {}, "Has añadido una meta y el camino es más largo. Lo que ya has subido sigue contando."));
  if (montana.celebrar) {
    figura.classList.add("montana--cima");
    pie.append(crear("p", { role: "status" }, "Todas tus metas, conseguidas. Disfruta de las vistas."));
  }
  figura.append(pie);
  return figura;
}

function crearTextos(montana, periodo) {
  if (montana.total === 0) {
    const nombre = periodo === "anual" ? "anual" : "semestral";
    return [crear("p", {}, `Añade un objetivo ${nombre} y pondré aquí su bandera.`)];
  }
  const siguiente = montana.siguiente ? ` · siguiente bandera: ${montana.siguiente}` : "";
  return [crear("p", { class: "montana__texto" }, crear("strong", {}, textoAvance(montana)), siguiente)];
}

function crearDibujo(montana, periodo, { alPulsarGrupo, desde = montana.avance } = {}) {
  const interactivo = Boolean(alPulsarGrupo);
  const sendero = crearSvg("path", { class: "montana__sendero", d: SENDERO });
  const largo = sendero.getTotalLength();
  const puntoEn = (parte) => sendero.getPointAtLength(largo * Math.min(1, Math.max(0, parte)));

  const persona = crearPersona();
  const mastiles = montana.banderas.map(({ posicion }) => puntoEn(posicion).x);
  const poner = (parte) => {
    const punto = puntoEn(parte);
    // Al llegar a una bandera se queda a su izquierda, para que se vean las dos.
    const apartar = Math.max(0, ...mastiles.map((x) => 1 - Math.abs(x - punto.x) / CERCA));
    const [x, y] = [punto.x - PASO_ATRAS * apartar, punto.y + 3 * apartar];
    persona.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  };
  const etiqueta =
    montana.total === 0 ? "Una montaña sin banderas todavía" : `${textoAvance(montana)} hacia tus metas del ${PERIODOS[periodo]}`;

  // El dibujo sigue más allá del recuadro a los lados: así llena cualquier ancho sin deformarse.
  const dibujo = crearSvg(
    "svg",
    { class: "montana__dibujo", viewBox: "104 0 312 252", role: interactivo ? "group" : "img", "aria-label": etiqueta },
    crearSvg("rect", { x: -900, y: -100, width: 2320, height: 460, fill: "#f3ebf4" }),
    crearSvg("circle", { class: "montana__sol", cx: 318, cy: 50, r: 27, fill: "#e8b765" }),
    crearSvg("path", { fill: "#e0d3e6", d: "M-900 180C-500 120-250 190 0 172S420 150 620 176S1100 130 1420 170V360H-900Z" }),
    crearSvg("path", { fill: "#8a719e", d: "M-900 252C-300 244 0 238 0 238C130 222 226 124 292 62Q306 46 320 62C370 120 430 200 520 226C700 246 1420 252 1420 252V360H-900Z" }),
    crearSvg("path", { fill: "#5a4a70", d: "M306 54Q312 52 320 62C370 120 430 200 520 226C700 246 1420 252 1420 252V360H330C350 200 300 180 322 130C328 100 304 90 306 54Z" }),
    sendero,
    ...montana.banderas.map((bandera) => crearBandera(bandera, puntoEn(bandera.posicion), alPulsarGrupo)),
    persona,
  );

  const seMueve = interactivo && desde !== montana.avance && !sinMovimiento();
  poner(seMueve ? desde : montana.avance);
  if (seMueve) {
    let inicio;
    const paso = (ahora) => {
      inicio ??= ahora;
      const parte = Math.min(1, (ahora - inicio) / DURACION);
      poner(desde + (montana.avance - desde) * suavizar(parte));
      if (parte < 1 && dibujo.isConnected) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }
  return dibujo;
}

/** Con una meta, enlaza a su plan. Con varias juntas, lleva a la lista. Conseguida, un tick. */
function crearBandera({ metas, conseguida }, { x, y }, alPulsarGrupo) {
  const varias = metas.length > 1;
  const nombre = varias ? `${metas.length} metas: ${metas.map(({ titulo }) => titulo).join(", ")}` : metas[0].titulo;
  const etiqueta = `${nombre}${conseguida ? (varias ? ", conseguidas" : ", conseguida") : ""}`;
  const partes = [
    crearSvg("path", { d: "M0 0V-30", stroke: "#3b3147", "stroke-width": 2.5 }),
    crearSvg("path", { d: "M0 -30H24L18 -22L24 -14H0Z", fill: conseguida ? "#4f6350" : "#e8a94a", stroke: "#3b3147", "stroke-width": 1.5 }),
    conseguida ? crearSvg("path", { d: "M5 -22L9 -18L16 -26", fill: "none", stroke: "#fffdf9", "stroke-width": 2.5 }) : "",
    varias && !conseguida ? crearSvg("text", { x: 9, y: -17.5, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: "#3b3147" }, String(metas.length)) : "",
  ];
  const transform = `translate(${x.toFixed(1)} ${y.toFixed(1)})`;
  if (!alPulsarGrupo) return crearSvg("g", { transform }, ...partes);

  const zona = crearSvg("rect", { class: "montana__zona", x: -11, y: -38, width: 44, height: 44, rx: 8 });
  const titulo = crearSvg("title", {}, etiqueta);
  if (!varias) return crearSvg("a", { class: "montana__bandera", href: `#/vision/${metas[0].id}`, transform, "aria-label": etiqueta }, titulo, zona, ...partes);
  const grupo = crearSvg("g", { class: "montana__bandera", role: "button", tabindex: 0, transform, "aria-label": `${etiqueta}. Ver en la lista` }, titulo, zona, ...partes);
  grupo.addEventListener("click", alPulsarGrupo);
  grupo.addEventListener("keydown", (evento) => {
    if (evento.key !== "Enter" && evento.key !== " ") return;
    evento.preventDefault();
    alPulsarGrupo();
  });
  return grupo;
}

/** Alguien con mochila y bastón, sin rasgos. Los pies están en el punto 0,0. */
const crearPersona = () =>
  crearSvg(
    "g",
    { class: "montana__persona" },
    crearSvg("path", { d: "M-6 0L-3 -13H3L8 0", fill: "none", stroke: "#3b3147", "stroke-width": 4 }),
    crearSvg("rect", { x: -7, y: -30, width: 13, height: 18, rx: 6, fill: "#d9785f" }),
    crearSvg("rect", { x: -12, y: -29, width: 7, height: 14, rx: 3, fill: "#4f6350" }),
    crearSvg("circle", { cx: 1, cy: -37, r: 7, fill: "#f0c3a4" }),
    crearSvg("path", { d: "M-7 -38A8 8 0 0 1 9 -39Z", fill: "#3b3147" }),
    crearSvg("path", { d: "M5 -24L13 -19M13 -23V0", stroke: "#3b3147", "stroke-width": 3 }),
  );
