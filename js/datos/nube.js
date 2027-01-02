// Lee y cambia filas en Supabase. Todo va por filas y con la fecha del último cambio (`updated_at`) como marca:
// una fila solo se cambia o se borra si sigue como se leyó. Así, dos dispositivos a la vez no se pisan.
import { COLUMNAS, crearFilas, PERFIL, TABLAS, TABLAS_NUEVAS } from "./filas.js";

const PAGINA = 1000; // Lo más que devuelve Supabase de una vez.
const IDS_POR_PETICION = 100; // Van en la dirección, que no puede ser muy larga.
const FILAS_POR_PETICION = 200;

/** `tipo`: "conexion", "caducada", "choque" (la fila ya no está como se leyó), "sin-tabla" u "otro". */
export class ErrorNube extends Error {
  constructor(tipo) {
    super(`Error de la nube: ${tipo}`);
    this.name = "ErrorNube";
    this.tipo = tipo;
  }
}

function tipoDe({ code }, status) {
  if (!status || status >= 500 || status === 429) return "conexion";
  if (["PGRST205", "42P01"].includes(code)) return "sin-tabla";
  if (status === 401 || code === "42501") return "caducada";
  if (status === 409 || ["23505", "23503"].includes(code)) return "choque";
  return "otro";
}

const trocear = (lista, largo) => Array.from({ length: Math.ceil(lista.length / largo) }, (_, indice) => lista.slice(indice * largo, (indice + 1) * largo));

/** `cliente`: el de la librería. `usuario`: el id de quien ha entrado. */
export function crearNube(cliente, usuario) {
  const aServidor = (tabla, fila) => (tabla === "perfiles" && "id" in fila ? { ...fila, id: usuario } : fila);
  const idDe = (tabla, id) => (tabla === "perfiles" ? usuario : id);
  const suId = (tabla, id) => (tabla === "perfiles" ? PERFIL : id);

  async function pedir(peticion) {
    const { data, error, count, status } = await peticion.retry(false); // De repetir se encarga js/datos/cuenta.js.
    if (error) throw new ErrorNube(tipoDe(error, status));
    return { filas: data, total: count };
  }

  /** Todas las filas de una tabla, página a página. Se avanza por id, para no saltarse ninguna si entran otras. */
  async function leerEntera(tabla, columnas) {
    const leidas = [];
    let total = null;
    while (total === null || leidas.length < total) {
      let peticion = cliente.from(tabla).select(columnas, total === null ? { count: "exact" } : {});
      if (leidas.length) peticion = peticion.gt("id", leidas.at(-1).id);
      const { filas, total: cuantas } = await pedir(peticion.order("id").limit(PAGINA));
      total ??= cuantas;
      if (!filas.length) break;
      leidas.push(...filas);
    }
    return leidas;
  }

  return {
    /** Qué filas hay y cuándo cambió cada una: { tabla: Map(id → marca) }. Null en las nuevas que aún no existan. */
    async indice() {
      const leerMarcas = async (tabla) => {
        try {
          return new Map((await leerEntera(tabla, "id,updated_at")).map(({ id, updated_at: marca }) => [suId(tabla, id), marca]));
        } catch (error) {
          if (error.tipo === "sin-tabla" && TABLAS_NUEVAS.includes(tabla)) return null;
          throw error;
        }
      };
      const tablas = await Promise.all(TABLAS.map(leerMarcas));
      return Object.fromEntries(TABLAS.map((tabla, indice) => [tabla, tablas[indice]]));
    },

    /** Las filas pedidas, { tabla: [ids] }: devuelve { filas, marcas }. Las que ya no estén, faltan. */
    async leer(pedidas) {
      const filas = crearFilas();
      const marcas = crearFilas();
      await Promise.all(
        TABLAS.map(async (tabla) => {
          const ids = pedidas[tabla];
          const columnas = [...COLUMNAS[tabla], "updated_at"].join(",");
          const leidas =
            ids.length > PAGINA / 2
              ? await leerEntera(tabla, columnas)
              : (await Promise.all(trocear(ids, IDS_POR_PETICION).map((parte) => pedir(cliente.from(tabla).select(columnas).in("id", parte.map((id) => idDe(tabla, id))))))).flatMap((una) => una.filas);
          const buscadas = new Set(ids);
          for (const { updated_at: marca, ...fila } of leidas) {
            const id = suId(tabla, fila.id);
            if (!buscadas.has(id)) continue;
            filas[tabla].set(id, { ...fila, id });
            marcas[tabla].set(id, marca);
          }
        }),
      );
      return { filas, marcas };
    },

    /** Crea filas y devuelve sus marcas: Map(id → marca). Si alguna ya existe, no crea ninguna y avisa. */
    async crear(tabla, filas) {
      const marcas = new Map();
      for (const parte of trocear(filas, FILAS_POR_PETICION)) {
        const { filas: creadas } = await pedir(cliente.from(tabla).insert(parte.map((fila) => aServidor(tabla, fila))).select("id,updated_at"));
        for (const { id, updated_at: marca } of creadas) marcas.set(suId(tabla, id), marca);
      }
      return marcas;
    },

    /** Cambia algunos campos de una fila, si sigue con esa marca. Devuelve la nueva. */
    async cambiar(tabla, id, campos, marca) {
      const { filas } = await pedir(cliente.from(tabla).update(campos).eq("id", idDe(tabla, id)).eq("updated_at", marca).select("id,updated_at"));
      if (!filas.length) throw new ErrorNube("choque");
      return filas[0].updated_at;
    },

    /** Borra una fila, si sigue con esa marca. */
    async borrar(tabla, id, marca) {
      const { filas } = await pedir(cliente.from(tabla).delete().eq("id", idDe(tabla, id)).eq("updated_at", marca).select("id"));
      if (!filas.length) throw new ErrorNube("choque");
    },

    /** Borra la cuenta de quien ha entrado, con todo lo suyo. Ver supabase/migrations/. */
    async borrarCuenta() {
      await pedir(cliente.rpc("borrar_mi_cuenta"));
    },
  };
}
