// La frase del día. Se guarda cuál ha tocado, para que no cambie en todo el día,
// y las que ya han salido, para no repetir hasta agotar la lista.
import { FRASES } from "../modulos/frases.js";

export const crearFrase = () => ({ dia: null, id: null, vistas: [] });

/** Frases entre las que se elige, según lo que se haya puesto en Ajustes. */
function disponibles(datos) {
  const { frases } = datos.preferencias;
  return [...(frases === "todas" || frases === "cauce" ? FRASES : []), ...(frases === "todas" || frases === "mias" ? datos.frases : [])];
}

/** Número que parece al azar, pero es siempre el mismo para el mismo día. */
function mezclar(clave) {
  let numero = 2166136261;
  for (const letra of clave) numero = Math.imul(numero ^ letra.charCodeAt(0), 16777619);
  return (numero ^ (numero >>> 15)) >>> 0;
}

/** Elige la frase de `hoy`, si falta. Devuelve si ha habido cambios. */
export function ponerFraseAlDia(datos, hoy) {
  const lista = disponibles(datos);
  if (lista.length === 0) return false;
  const { dia, id, vistas } = datos.frase;
  if (dia === hoy && lista.some((frase) => frase.id === id)) return false;

  const existentes = new Set(lista.map((frase) => frase.id));
  let salidas = vistas.filter((una) => existentes.has(una));
  // Al agotar la lista se empieza otra vuelta, sin repetir la última.
  if (salidas.length === lista.length) salidas = lista.length > 1 ? salidas.slice(-1) : [];
  const quedan = lista.filter((frase) => !salidas.includes(frase.id));
  const elegida = quedan[mezclar(hoy) % quedan.length];
  datos.frase = { dia: hoy, id: elegida.id, vistas: [...salidas, elegida.id] };
  return true;
}

/** { texto, autor, obra } de hoy, o null si están ocultas o no hay ninguna. */
export const fraseDeHoy = (datos) => disponibles(datos).find((frase) => frase.id === datos.frase.id) ?? null;
