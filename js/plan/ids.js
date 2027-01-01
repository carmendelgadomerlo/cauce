// Identificadores de lo que la app crea sola. Salen siempre iguales del mismo origen: si dos dispositivos
// hacen lo mismo el mismo día, crean el mismo elemento y no dos. Lo que crea la persona lleva uno al azar.

/** Resumen de un texto en 16 cifras. No sirve para proteger nada: solo para no repetir. */
function resumir(texto, semilla) {
  let uno = 0xdeadbeef ^ semilla;
  let otro = 0x41c6ce57 ^ semilla;
  for (const letra of texto) {
    const codigo = letra.codePointAt(0);
    uno = Math.imul(uno ^ codigo, 2654435761);
    otro = Math.imul(otro ^ codigo, 1597334677);
  }
  uno = Math.imul(uno ^ (uno >>> 16), 2246822507) ^ Math.imul(otro ^ (otro >>> 13), 3266489909);
  otro = Math.imul(otro ^ (otro >>> 16), 2246822507) ^ Math.imul(uno ^ (uno >>> 13), 3266489909);
  return [uno, otro].map((numero) => (numero >>> 0).toString(16).padStart(8, "0")).join("");
}

/** `origen`: de qué elemento y de qué día sale. */
export function idDe(...origen) {
  const texto = JSON.stringify(origen);
  return `auto-${resumir(texto, 0)}${resumir(texto, 1)}`;
}
