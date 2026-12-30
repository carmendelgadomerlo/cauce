// Agua: tantos vasos al día como elija el usuario. La app no recomienda cantidades.
// Cada día se guarda como una lista de vasos: [true, true, false] son 2 de 3.

/** Límite técnico, para que las gotas quepan en pantalla. No es una recomendación. */
export const MAXIMO_VASOS = 20;

export const esObjetivoAgua = (vasos) => Number.isInteger(vasos) && vasos >= 1 && vasos <= MAXIMO_VASOS;

export const contarVasos = (vasos) => vasos.filter(Boolean).length;

export const textoVasos = (hechos, total) => `${hechos} de ${total} ${total === 1 ? "vaso" : "vasos"}`;

/** Ajusta los vasos de un día a otro objetivo, sin perder los que quepan. */
function ajustar(vasos, objetivo) {
  if (vasos.length <= objetivo) return [...vasos, ...Array(objetivo - vasos.length).fill(false)];
  const llenos = contarVasos(vasos);
  return Array.from({ length: objetivo }, (_, indice) => indice < llenos);
}

/**
 * Prepara los vasos de `clave` según el objetivo actual. Los demás días no cambian,
 * así que cada día empieza vacío y el pasado conserva su objetivo.
 * Devuelve si ha habido cambios.
 */
export function ponerAguaAlDia(datos, clave) {
  const { objetivo, dias } = datos.agua;
  if (!objetivo || !datos.preferencias.modulos.includes("agua")) return false;
  if (dias[clave]?.length === objetivo) return false;
  dias[clave] = ajustar(dias[clave] ?? [], objetivo);
  return true;
}
