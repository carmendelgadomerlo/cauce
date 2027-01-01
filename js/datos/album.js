// Parte del almacén que trabaja con fotos: el tablero, las portadas y las copias de seguridad.
// Al añadir, primero se guarda la foto y después el dato; al borrar, al revés. Así, si algo
// falla a medias, como mucho sobra una foto: nunca falta.
import { esLamina } from "../modulos/laminas.js";
import { buscarDibujo, ETIQUETA_MAXIMA } from "../modulos/metas.js";
import { clavesAnteriores, claveSiguiente, clavesDe, crearTablero, deseosMaximos, esClaveTablero, esDeLaApp, esSemilla, fotosUsadas, repartirDeseos, TEXTO_MAXIMO } from "../plan/tablero.js";
import { aTexto, deTexto, revisarFoto } from "./fotos.js";

/** `tableroDe`: el de una clave, con sus piezas conseguidas señaladas. `dibujar`: ver js/modulos/dibujante.js. */
export function crearAlbum({ leer, cambiar, hoy, fotos, crearId, tableroDe, dibujar }) {
  const borrarFoto = async (id) => {
    if (id && !esDeLaApp(id)) await fotos.borrar(id).catch(() => {}); // Una foto suelta no estorba.
  };

  /** Guarda la foto, si la hay, y luego el dato. Si el dato falla, quita la foto. */
  async function conFoto(foto, guardarDato) {
    if (!foto) return guardarDato(null);
    await revisarFoto(foto);
    const id = crearId();
    await fotos.guardar(id, foto);
    try {
      return guardarDato(id);
    } catch (error) {
      await borrarFoto(id);
      throw error;
    }
  }

  const piezasDe = (datos, clave) => {
    if (!esClaveTablero(clave)) throw new Error("Tablero desconocido.");
    datos.tablero[clave] ??= crearTablero();
    return datos.tablero[clave].piezas;
  };

  return {
    /** Tablero de un periodo, "anual" o "semestral". Con `clave`, otro: los anteriores no se cambian. */
    async cargarTablero(periodo, clave = null) {
      const datos = leer();
      const { tablero, objetivos, preferencias } = datos;
      const actual = clavesDe(hoy())[periodo];
      const elegida = clave ?? actual;
      const siguiente = claveSiguiente(periodo, hoy());
      return {
        ...tableroDe(datos, elegida),
        esActual: elegida === actual,
        editable: [actual, siguiente].includes(elegida),
        siguiente,
        figura: preferencias.figura,
        anteriores: clavesAnteriores(tablero, periodo, hoy()),
        objetivos: objetivos.map(({ id, titulo }) => ({ id, titulo })),
      };
    },

    /**
     * Monta el collage con un deseo por línea. Los que ya estaban se quedan como estaban; los nuevos buscan su
     * dibujo y, si no hay ninguno que encaje, van escritos sobre una pintura. Si uno es el título de un
     * objetivo, se enlaza con él.
     */
    async crearCollage(clave, deseos) {
      if (!deseos.length || deseos.some((deseo) => deseo.length > TEXTO_MAXIMO)) throw new Error("Escribe deseos cortos.");
      // Primero los dibujos, que pueden tardar, y después se guarda todo de una vez.
      const { tablero, preferencias } = leer();
      const { orden } = repartirDeseos(tablero[clave]?.piezas ?? [], deseos);
      const usados = new Set(orden.map(({ foto }) => foto).filter(Boolean));
      const dibujos = new Map();
      for (const texto of orden.filter((una) => typeof una === "string")) {
        const dibujo = await dibujar({ texto, figura: preferencias.figura, usados }).catch(() => null);
        if (dibujo) usados.add(dibujo.foto);
        dibujos.set(texto, [...(dibujos.get(texto) ?? []), dibujo]);
      }
      const quitadas = cambiar((datos) => {
        const piezas = piezasDe(datos, clave);
        if (deseos.length > deseosMaximos(piezas)) throw new Error("Son demasiados deseos.");
        const reparto = repartirDeseos(piezas, deseos);
        datos.tablero[clave].piezas = reparto.orden.map((una) => {
          if (typeof una !== "string") return una;
          const dibujo = dibujos.get(una)?.shift();
          const objetivoId = datos.objetivos.find(({ titulo }) => titulo === una)?.id ?? null;
          return { id: crearId(), tipo: dibujo ? "foto" : "texto", texto: una, etiqueta: dibujo?.etiqueta ?? "", foto: dibujo?.foto ?? null, objetivoId };
        });
        return reparto.quitadas;
      });
      for (const { foto } of quitadas) await borrarFoto(foto);
    },

    /** Cambia la composición. */
    async recomponer(clave, semilla) {
      if (!esSemilla(semilla)) throw new Error("Composición desconocida.");
      cambiar((datos) => {
        piezasDe(datos, clave);
        datos.tablero[clave].semilla = semilla;
      });
    },

    /**
     * Cambia una pieza. `imagen`: un dibujo; una lámina, para escribir el deseo encima; null, para que la
     * pintura la ponga la composición, o nada, para dejar la que hay. `archivo`: una imagen propia, ya reducida.
     */
    async guardarPieza(clave, { id, texto = "", etiqueta = "", objetivoId = null, imagen }, archivo = null) {
      const nuevo = { texto: String(texto).trim(), etiqueta: String(etiqueta).trim() };
      if (nuevo.texto.length > TEXTO_MAXIMO || nuevo.etiqueta.length > ETIQUETA_MAXIMA) throw new Error("Escribe un texto corto.");
      if (imagen && !esLamina(imagen) && !buscarDibujo(imagen)) throw new Error("Imagen desconocida.");
      let sobra = null;
      await conFoto(archivo, (propia) =>
        cambiar((datos) => {
          const pieza = piezasDe(datos, clave).find((una) => una.id === id);
          if (!pieza) throw new Error("Esa pieza ya no existe.");
          const foto = propia ?? (imagen === undefined ? pieza.foto : imagen);
          const tipo = foto === pieza.foto ? pieza.tipo : propia || buscarDibujo(foto) ? "foto" : "texto";
          // Solo una imagen propia puede ir sin palabras: lo demás es un deseo escrito.
          if (!nuevo.texto && (tipo === "texto" || esDeLaApp(foto))) throw new Error("Escribe tu deseo.");
          if (foto !== pieza.foto) sobra = pieza.foto;
          const objetivo = datos.objetivos.some((uno) => uno.id === objetivoId) ? objetivoId : null;
          Object.assign(pieza, nuevo, { tipo, foto, objetivoId: objetivo });
        }),
      );
      await borrarFoto(sobra);
    },

    async borrarPieza(clave, id) {
      const borrada = cambiar((datos) => {
        const piezas = piezasDe(datos, clave);
        const pieza = piezas.find((una) => una.id === id);
        datos.tablero[clave].piezas = piezas.filter((una) => una !== pieza);
        return pieza;
      });
      await borrarFoto(borrada?.foto);
    },

    /** La foto, o null si no está: por ejemplo, tras restaurar una copia sin fotos. */
    async leerFoto(id) {
      return fotos.leer(id).catch(() => null);
    },

    /** Pone la portada de un libro o, con null, vuelve a la dibujada. */
    async ponerPortada(libroId, archivo) {
      const anterior = await conFoto(archivo, (foto) =>
        cambiar((datos) => {
          const libro = datos.libros.find((uno) => uno.id === libroId);
          if (!libro) throw new Error("Ese libro ya no existe.");
          const { foto: antes } = libro;
          if (foto) libro.foto = foto;
          else delete libro.foto;
          return antes;
        }),
      );
      await borrarFoto(anterior);
    },

    borrarFoto,

    /** Cuántas fotos propias hay, para ofrecer incluirlas en la copia. */
    async contarFotos() {
      return fotosUsadas(leer()).length;
    },

    /** Copia de todos los datos, en texto JSON. Con `conFotos`, también las fotos. */
    async exportar({ conFotos = false } = {}) {
      const datos = leer();
      if (!conFotos) return JSON.stringify(datos, null, 2);
      const incluidas = {};
      for (const id of fotosUsadas(datos)) {
        const foto = await fotos.leer(id);
        if (foto) incluidas[id] = await aTexto(foto);
      }
      return JSON.stringify({ ...datos, fotos: incluidas });
    },

    /** Guarda las fotos de una copia ya restaurada y quita las que nadie usa. Devuelve cuántas han fallado. */
    async restaurarFotos(texto) {
      const incluidas = JSON.parse(texto).fotos ?? {};
      const usadas = new Set(fotosUsadas(leer()));
      let fallidas = 0;
      for (const id of usadas) {
        if (typeof incluidas[id] !== "string") continue;
        try {
          await fotos.guardar(id, await deTexto(incluidas[id]));
        } catch {
          fallidas += 1;
        }
      }
      for (const id of await fotos.listar().catch(() => [])) if (!usadas.has(id)) await borrarFoto(id);
      return fallidas;
    },
  };
}
