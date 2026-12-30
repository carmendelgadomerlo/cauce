// Patrones de energía por día de la semana. Son observaciones de lo que se ha marcado.
import { diaSemana, sumarDias } from "./fechas.js";

const SEMANAS = 4;
const REGISTROS_POR_DIA = 3;
const DIFERENCIA = 0.5; // Lo que un día se aparta de la media para contar como alto o bajo.

/**
 * Media de cada día de la semana y qué días son altos o bajos. `medias` es null hasta que hay
 * 4 semanas y 3 registros de cada día. Devuelve null sin el módulo activo o sin registros.
 */
export function resumirEnergia(datos, hoy) {
  if (!datos.preferencias.modulos.includes("energia")) return null;
  const claves = Object.keys(datos.energia).filter((clave) => clave <= hoy);
  if (claves.length === 0) return null;

  const niveles = Array.from({ length: 7 }, () => []);
  for (const clave of claves) niveles[diaSemana(clave) - 1].push(datos.energia[clave]);
  const primero = claves.reduce((una, otra) => (una < otra ? una : otra));
  const haySemanas = sumarDias(primero, SEMANAS * 7 - 1) <= hoy;
  if (!haySemanas || niveles.some((lista) => lista.length < REGISTROS_POR_DIA)) {
    return { registros: claves.length, medias: null, altos: [], bajos: [] };
  }

  const media = (lista) => lista.reduce((suma, nivel) => suma + nivel, 0) / lista.length;
  const medias = niveles.map((lista, indice) => ({ dia: indice + 1, media: media(lista) }));
  const general = media(medias.map((uno) => uno.media));
  const dias = (cumple) => medias.filter((uno) => cumple(uno.media - general)).map((uno) => uno.dia);
  return {
    registros: claves.length,
    medias,
    altos: dias((diferencia) => diferencia >= DIFERENCIA),
    bajos: dias((diferencia) => diferencia <= -DIFERENCIA),
  };
}

/** Días de la semana altos y bajos, o null si todavía no hay patrón. */
export function patronEnergia(datos, hoy) {
  const resumen = resumirEnergia(datos, hoy);
  return resumen && resumen.altos.length + resumen.bajos.length > 0 ? resumen : null;
}
