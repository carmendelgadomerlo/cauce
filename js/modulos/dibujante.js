// Conseguir el dibujo de un deseo, separado de montar el collage (js/plan/collage.js y js/pantallas/collage.js).
// Hoy sale de la colección de Cauce, en el dispositivo y sin conexión. El almacén recibe el dibujante al crearse,
// así que otro podría sacarlo de otro sitio sin tocar el resto.
import { dibujoPara } from "./metas.js";

/**
 * Un dibujante recibe { texto, figura, usados } y promete { foto, etiqueta }, o null si no tiene nada que
 * encaje: entonces el deseo va escrito sobre una pintura. `usados`: los ids de los dibujos que ya están.
 */
export async function dibujarDeLaColeccion({ texto, figura, usados }) {
  const dibujo = dibujoPara(texto, { figura, usados });
  return dibujo && { foto: dibujo.id, etiqueta: dibujo.etiqueta };
}
