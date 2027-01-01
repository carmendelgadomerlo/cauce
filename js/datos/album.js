// Parte del almacén que trabaja con fotos: el tablero, las portadas y las copias de seguridad.
// Al añadir, primero se guarda la foto y después el dato; al borrar, al revés. Así, si algo
// falla a medias, como mucho sobra una foto: nunca falta.
import { esLamina } from "../modulos/laminas.js";
import { buscarDibujo } from "../modulos/metas.js";
import { clavesAnteriores, claveSiguiente, clavesDe, crearTablero, esClaveTablero, esDeLaApp, fotosUsadas, PIEZAS_MAXIMAS, PLANTILLAS, TEXTO_MAXIMO } from "../plan/tablero.js";
import { aTexto, deTexto, revisarFoto } from "./fotos.js";

/** `tableroDe`: el de una clave, con sus piezas conseguidas señaladas. */
export function crearAlbum({ leer, cambiar, hoy, fotos, crearId, tableroDe }) {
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
     * Añade una pieza o, con `id`, cambia la que hay. `imagen`: el dibujo de una meta o el fondo de una frase,
     * que con null es un color liso. `archivo`: una imagen propia, ya reducida. Sin ninguna, se queda la que había.
     */
    async guardarPieza(clave, { id, tipo, texto = "", objetivoId = null, imagen }, archivo = null) {
      const limpio = String(texto).trim();
      if (!["foto", "texto"].includes(tipo)) throw new Error("Pieza desconocida.");
      if (limpio.length > TEXTO_MAXIMO || (!limpio && (tipo === "texto" || imagen))) throw new Error("Escribe un texto corto.");
      const vale = tipo === "texto" ? !archivo && (!imagen || esLamina(imagen)) : archivo ? !imagen : imagen ? buscarDibujo(imagen) : id && imagen === undefined;
      if (!vale) throw new Error("Elige una imagen.");
      let sobra = null;
      await conFoto(archivo, (nueva) =>
        cambiar((datos) => {
          const foto = nueva ?? imagen;
          const piezas = piezasDe(datos, clave);
          const objetivo = datos.objetivos.some((uno) => uno.id === objetivoId) ? objetivoId : null;
          if (!id) {
            if (piezas.length >= PIEZAS_MAXIMAS) throw new Error(`Caben ${PIEZAS_MAXIMAS} piezas como mucho.`);
            piezas.push({ id: crearId(), tipo, texto: limpio, foto: foto ?? null, objetivoId: objetivo });
            return;
          }
          const pieza = piezas.find((una) => una.id === id);
          if (!pieza) throw new Error("Esa pieza ya no existe.");
          if (pieza.tipo !== tipo) throw new Error("Esa pieza es de otro tipo.");
          if (foto !== undefined && foto !== pieza.foto) sobra = pieza.foto;
          Object.assign(pieza, { texto: limpio, objetivoId: objetivo, ...(foto !== undefined ? { foto } : {}) });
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

    /** Mueve una pieza un sitio antes (-1) o después (1). */
    async moverPieza(clave, id, paso) {
      cambiar((datos) => {
        const piezas = piezasDe(datos, clave);
        const sitio = piezas.findIndex((una) => una.id === id);
        const otro = sitio + paso;
        if (sitio < 0 || !piezas[otro]) throw new Error("No se puede mover más.");
        [piezas[sitio], piezas[otro]] = [piezas[otro], piezas[sitio]];
      });
    },

    async elegirPlantilla(clave, plantilla) {
      if (!PLANTILLAS.some(({ id }) => id === plantilla)) throw new Error("Plantilla desconocida.");
      cambiar((datos) => {
        piezasDe(datos, clave);
        datos.tablero[clave].plantilla = plantilla;
      });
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
