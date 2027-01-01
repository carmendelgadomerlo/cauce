// Dibujos de metas de «Mi tablero»: propios de Cauce, en assets/metas/. No se redibujan. En assets/metas/acuarela/
// está cada uno ya pasado a acuarela, que es como sale en el collage: así no depende de los filtros del navegador.
// En la pieza se guarda el id del dibujo: "meta-casa" o, si lleva una persona, "meta-leer-mujer".
// `etiqueta`: el nombre corto que va en la cinta. `palabras`: con qué se reconoce lo que se escribe. Las que
// acaban en * valen también como principio de palabra, y las unidas con _ tienen que ir seguidas.
import { FIGURAS } from "./colecciones.js";

const meta = (id, nombre, etiqueta, palabras, conFigura = false) => ({ id, nombre, etiqueta, palabras: palabras.split(" "), conFigura });
// Con dos que encajan igual, gana la que va antes en esta lista.
const METAS = [
  meta("gym", "Ir al gimnasio", "gym", "gym gimnasio* pesas musculacion musculo* crossfit fuerza fuerte entrenar entreno* entrenamiento* deporte* ejercicio* en_forma tonificar fitness dominadas sentadillas pilates"),
  meta("comer", "Comer bien", "comer bien", "comer comida* alimenta* saludable* sano dieta* cocina* nutri* receta* fruta* verdura* adelgazar perder_peso bajar_peso azucar ultraprocesados"),
  meta("familia", "Tiempo en familia", "familia", "familia* hijo* hija* padre* madre* papa mama abuel* niño* niña* bebe* embaraz* herman* sobrin* nieto* nieta*"),
  meta("casa", "Una casa propia", "casa", "casa casita piso pisito hipoteca* vivienda* hogar apartamento* mudar* mudanza alquil* independizar* reforma* habitacion"),
  meta("viaje", "Viajar", "viajar", "viaj* avion vuelo* volar maleta* vacaciones pais paises europa mundo escapada* interrail mochiler* crucero* japon italia paris roma londres nueva_york islandia tailandia mexico portugal grecia camino_de_santiago"),
  meta("trabajo", "Un trabajo que me guste", "trabajo", "trabaj* empleo* puesto oficina ascenso* ascender profesion* sueldo* curro remoto teletrabaj* programador* desarrollador*", true),
  meta("estudios", "Terminar mis estudios", "estudios", "estudi* carrera grado master* titulo* universidad examen* oposicion* curso* aprobar graduar* graduacion doctorado tesis selectividad bootcamp formacion"),
  meta("ahorro", "Ahorrar con calma", "ahorrar", "ahorr* dinero hucha deuda* invertir inversion* gastar gasto* euros colchon ingresos"),
  meta("leer", "Leer más", "leer", "leer leyendo lectura* libro* novela* biblioteca", true),
  meta("idiomas", "Aprender un idioma", "idiomas", "idioma* ingles frances aleman italiano portugues chino japones coreano catalan euskera gallego"),
  meta("pareja", "Cuidar a quien quiero", "en pareja", "pareja amor boda* casarme casarnos novio* novia* marido mujer enamorar*"),
  meta("amistad", "Ratos con amistades", "amistades", "amig* amistad* cena* fiesta* conocer_gente hacer_amigos social socializar"),
  meta("negocio", "Mi propio negocio", "mi negocio", "negocio* empresa* tienda* emprend* autonom* client* vender freelance mi_marca"),
  meta("coche", "Un coche nuevo", "coche", "coche* carne_de_conducir carnet_de_conducir carnet carne conducir moto furgoneta* autocaravana* auto"),
  meta("playa", "Días de mar", "el mar", "playa* mar verano* costa nadar natacion bucear buceo surf isla* barco*"),
  meta("huerto", "Mi huerto", "huerto", "huert* planta plantas plantar jardin* cultivar terraza maceta* campo"),
  meta("mascota", "Un compañero peludo", "mascota", "mascota* perr* gato* gata* gatit* cachorro* adoptar animal*"),
  meta("crear", "Crear algo mío", "crear", "crear creativ* pintar pintura* dibuj* escribir arte* musica guitarra piano cantar foto* ceramica coser tejer ganchillo exposicion* manualidad*"),
  meta("fuerte", "Salir a correr", "correr", "correr corriendo running carrera_popular carreras maraton media_maraton trotar", true),
  meta("calma", "Vivir con más calma", "calma", "calma tranquil* descans* dormir medita* meditacion yoga paz respirar estres ansiedad despacio relaja* mindfulness autocuidado cuidarme cuidarse cuidar_de_mi salud_mental tiempo_para_mi", true),
];

const VARIANTES = FIGURAS.filter(({ id }) => id !== "ninguna");
const crearDibujo = ({ id, nombre, etiqueta, palabras }, figura = null) => {
  const archivo = figura ? `${id}-${figura.id}` : id;
  return { id: `meta-${archivo}`, meta: id, ruta: `assets/metas/${archivo}.svg`, acuarela: `assets/metas/acuarela/${archivo}.webp`, nombre, etiqueta, palabras, figura };
};
export const DIBUJOS = METAS.flatMap((una) => (una.conFigura ? VARIANTES.map((figura) => crearDibujo(una, figura)) : [crearDibujo(una)]));
export const buscarDibujo = (id) => DIBUJOS.find((uno) => uno.id === id);

const separar = (texto) => texto.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").split(/[^a-z0-9]+/).filter(Boolean);

// --- Reconocer lo escrito, todo en el dispositivo

/** Cómo suena una palabra, para las faltas más comunes: «biajar», «jimnasio», «aprovar», «haorrar». */
const sonido = (palabra) =>
  palabra.replace(/h/g, "").replace(/v/g, "b").replace(/ll/g, "y").replace(/g(?=[eiy])/g, "j").replace(/y/g, "i").replace(/z/g, "s").replace(/c(?=[ei])/g, "s").replace(/qu|k/g, "c").replace(/x/g, "s").replace(/(.)\1+/g, "$1");

/** Si de una a otra hay una sola letra de diferencia: cambiada, de más, de menos o dos seguidas del revés. */
function casiIgual(una, otra) {
  if (Math.abs(una.length - otra.length) > 1) return false;
  let sitio = 0;
  while (sitio < una.length && una[sitio] === otra[sitio]) sitio += 1;
  const [restoUna, restoOtra] = [una.slice(sitio), otra.slice(sitio)];
  return (
    restoUna.slice(1) === restoOtra.slice(1) || restoUna.slice(1) === restoOtra || restoUna === restoOtra.slice(1) ||
    (restoUna[0] === restoOtra[1] && restoUna[1] === restoOtra[0] && restoUna.slice(2) === restoOtra.slice(2))
  );
}

const LETRAS_PARA_ERRATAS = 6; // En palabras cortas, una letra cambia el significado: «caso» no es «casa».
const empieza = (escrita, raiz, esPrincipio) => (esPrincipio ? escrita.startsWith(raiz) : [raiz, `${raiz}s`, `${raiz}es`].includes(escrita));
const PRUEBAS = {
  exacta: empieza,
  // Tal cual o como suena: «cozinar en casa» va de cocinar.
  igual: (escrita, raiz, esPrincipio) => empieza(escrita, raiz, esPrincipio) || (sonido(raiz).length >= 4 && empieza(sonido(escrita), sonido(raiz), esPrincipio)),
  errata: (escrita, raiz, esPrincipio) => !esPrincipio && raiz.length >= LETRAS_PARA_ERRATAS && casiIgual(escrita, raiz),
};

/** En qué palabra de lo escrito empieza a encajar, o -1. */
function sitioDe({ palabras }, escritas, prueba) {
  const sitios = palabras.map((palabra) => {
    const esPrincipio = palabra.endsWith("*");
    const raices = separar(palabra.replaceAll("_", " "));
    return escritas.findIndex((_, sitio) => raices.every((raiz, paso) => escritas[sitio + paso] !== undefined && PRUEBAS[prueba](escritas[sitio + paso], raiz, esPrincipio)));
  });
  return Math.min(...sitios.map((sitio) => (sitio < 0 ? Infinity : sitio)));
}

const encaja = (dibujo, escritas) => sitioDe(dibujo, escritas, "exacta") !== Infinity;
const figuraValida = (figura) => (VARIANTES.some(({ id }) => id === figura) ? figura : null);

/**
 * El dibujo de un deseo, o null si no encaja con ninguno: no se inventa. Manda lo primero que se dice, así
 * «trabajar desde casa» es un trabajo. Solo si nada encaja se prueba con erratas.
 * `usados`: ids de los dibujos que ya están en el collage, para no repetir.
 */
export function dibujoPara(texto, { figura = null, usados = new Set() } = {}) {
  const metasUsadas = new Set([...usados].map((id) => buscarDibujo(id)?.meta));
  const escritas = separar(texto);
  const suya = figuraValida(figura) ?? VARIANTES[0].id;
  const visibles = DIBUJOS.filter((uno) => !uno.figura || uno.figura.id === suya);
  for (const prueba of ["igual", "errata"]) {
    const encajan = visibles.map((dibujo) => ({ dibujo, sitio: sitioDe(dibujo, escritas, prueba) })).filter(({ sitio }) => sitio !== Infinity).sort((uno, otro) => uno.sitio - otro.sitio);
    if (encajan.length) return encajan.find(({ dibujo }) => !metasUsadas.has(dibujo.meta))?.dibujo ?? null;
  }
  return null;
}

export const ETIQUETA_MAXIMA = 24;
/** Nombre corto para la cinta de una pieza que no lo tiene: su texto, si es breve, o el de su dibujo. */
export function etiquetaCorta(texto, foto) {
  if (texto.length <= ETIQUETA_MAXIMA) return texto;
  const dibujo = buscarDibujo(foto);
  if (dibujo) return dibujo.etiqueta;
  return `${texto.slice(0, ETIQUETA_MAXIMA - 1).replace(/\s+\S*$/, "")}…`;
}

/**
 * Dibujos para elegir, con los que encajan con lo escrito delante. De los que llevan una persona sale solo la
 * `figura` elegida en Deporte o, si no hay, las dos. `actual`: el que ya tiene la pieza, que sale siempre.
 */
export function dibujosPara({ texto = "", figura = null, actual = null } = {}) {
  const elegida = figuraValida(figura);
  const escritas = separar(texto);
  const visibles = DIBUJOS.filter((uno) => !uno.figura || !elegida || uno.figura.id === elegida || uno.id === actual);
  const repetido = (uno) => visibles.some((otro) => otro !== uno && otro.nombre === uno.nombre);
  return visibles
    .map((uno) => ({ id: uno.id, ruta: uno.ruta, etiqueta: uno.etiqueta, nombre: repetido(uno) ? `${uno.nombre} (${uno.figura.nombre.toLowerCase()})` : uno.nombre, encaja: encaja(uno, escritas) }))
    .sort((uno, otro) => otro.encaja - uno.encaja);
}
