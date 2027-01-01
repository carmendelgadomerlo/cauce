// Dibujos de metas de «Mi tablero»: propios de Cauce, en assets/metas/. No se redibujan.
// En la pieza se guarda el id del dibujo: "meta-casa" o, si lleva una persona, "meta-leer-mujer".
// `palabras`: con qué se reconoce lo que se escribe. Las que acaban en * valen también como principio de palabra.
import { FIGURAS } from "./colecciones.js";

const meta = (id, nombre, palabras, conFigura = false) => ({ id, nombre, palabras: palabras.split(" "), conFigura });
const METAS = [
  meta("casa", "Una casa propia", "casa piso hipoteca vivienda hogar apartamento mudar* mudanza alquil* reforma*"),
  meta("viaje", "Viajar", "viaj* avion vuelo maleta vacaciones pais* europa mundo escapada* conocer"),
  meta("playa", "Días de mar", "playa mar verano costa nadar bucear surf isla*"),
  meta("trabajo", "Un trabajo que me guste", "trabaj* empleo puesto oficina ascenso carrera profesion* sueldo curro", true),
  meta("estudios", "Terminar mis estudios", "estudi* carrera grado master titulo universidad examen* oposicion* curso* aprobar graduar*"),
  meta("ahorro", "Ahorrar con calma", "ahorr* dinero hucha deuda* invertir gastar euros colchon"),
  meta("familia", "Tiempo en familia", "familia* hijo* hija* padre* madre* abuel* niño* niña* bebe herman*"),
  meta("pareja", "Cuidar a quien quiero", "pareja amor boda casarme casarnos novio novia marido mujer cuidar querer"),
  meta("amistad", "Ratos con amistades", "amig* amistad* quedar grupo cena* fiesta*"),
  meta("negocio", "Mi propio negocio", "negocio* empresa tienda emprender autonom* client* vender"),
  meta("coche", "Un coche nuevo", "coche* carne conducir moto furgoneta auto"),
  meta("leer", "Leer más", "leer lectura* libro* novela* biblioteca", true),
  meta("idiomas", "Aprender un idioma", "idioma* ingles frances aleman italiano portugues chino japones catalan euskera gallego hablar"),
  meta("huerto", "Mi huerto", "huert* planta* plantar jardin* cultivar terraza maceta* verdura* campo"),
  meta("mascota", "Un compañero peludo", "mascota* perr* gat* cachorro* adoptar animal*"),
  meta("crear", "Crear algo mío", "crear pintar pintura dibuj* escribir arte* musica guitarra piano foto* ceramica coser exposicion* manualidad*"),
  meta("fuerte", "Estar fuerte", "fuerte fuerza gimnasio deporte* entrenar correr carrera* maraton musculo* ejercicio* salud forma", true),
  meta("calma", "Vivir con más calma", "calma tranquil* descans* dormir medit* yoga paz respirar estres parar despacio", true),
];

const VARIANTES = FIGURAS.filter(({ id }) => id !== "ninguna");
const crearDibujo = ({ id, nombre, palabras }, figura = null) => {
  const archivo = figura ? `${id}-${figura.id}` : id;
  return { id: `meta-${archivo}`, ruta: `assets/metas/${archivo}.svg`, nombre, palabras, figura };
};
export const DIBUJOS = METAS.flatMap((una) => (una.conFigura ? VARIANTES.map((figura) => crearDibujo(una, figura)) : [crearDibujo(una)]));
export const buscarDibujo = (id) => DIBUJOS.find((uno) => uno.id === id);

const separar = (texto) => texto.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").split(/[^a-z0-9]+/).filter(Boolean);

/** Si alguna palabra del texto es de las del dibujo. Un plural sencillo también vale. */
function encaja({ palabras }, escritas) {
  return palabras.some((palabra) => {
    const [raiz] = separar(palabra);
    return escritas.some((una) => (palabra.endsWith("*") ? una.startsWith(raiz) : [raiz, `${raiz}s`, `${raiz}es`].includes(una)));
  });
}

/**
 * Dibujos para elegir, con los que encajan con lo escrito delante. De los que llevan una persona sale solo la
 * `figura` elegida en Deporte o, si no hay, las dos. `actual`: el que ya tiene la pieza, que sale siempre.
 */
export function dibujosPara({ texto = "", figura = null, actual = null } = {}) {
  const elegida = VARIANTES.some(({ id }) => id === figura) ? figura : null;
  const escritas = separar(texto);
  const visibles = DIBUJOS.filter((uno) => !uno.figura || !elegida || uno.figura.id === elegida || uno.id === actual);
  const repetido = (uno) => visibles.some((otro) => otro !== uno && otro.nombre === uno.nombre);
  return visibles
    .map((uno) => ({ id: uno.id, ruta: uno.ruta, nombre: repetido(uno) ? `${uno.nombre} (${uno.figura.nombre.toLowerCase()})` : uno.nombre, encaja: encaja(uno, escritas) }))
    .sort((uno, otro) => otro.encaja - uno.encaja);
}
