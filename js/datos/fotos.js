// Dónde se guardan las fotos: IndexedDB para los datos propios y la memoria para la demo.
// Nunca salen del dispositivo. En los demás datos solo se guarda el identificador de cada una.
const BASE = "cauce"; // Las de «sin cuenta». Las de una cuenta van en otra base, con su id.
const TABLA = "fotos";
const TAMANO_MAXIMO = 3 * 1024 * 1024; // Ya reducidas pesan mucho menos.

// Primeros bytes de cada tipo. No basta con fiarse del nombre del archivo ni de lo que dice ser.
const FIRMAS = [
  { tipo: "image/jpeg", encaja: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { tipo: "image/png", encaja: (b) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, i) => b[i] === byte) },
  { tipo: "image/webp", encaja: (b) => String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP" },
];

/** Tipo real de una imagen, o null si no es JPG, PNG ni WebP. Un SVG nunca pasa. */
export async function tipoDeImagen(archivo) {
  const bytes = new Uint8Array(await archivo.slice(0, 12).arrayBuffer());
  return FIRMAS.find(({ encaja }) => encaja(bytes))?.tipo ?? null;
}

/** Falla si no es una foto que se pueda guardar. */
export async function revisarFoto(foto) {
  if (!(foto instanceof Blob) || foto.size > TAMANO_MAXIMO || !(await tipoDeImagen(foto))) throw new Error("Esa foto no vale.");
}

/** Foto → texto, para la copia de seguridad. */
export async function aTexto(foto) {
  const bytes = new Uint8Array(await foto.arrayBuffer());
  let binario = "";
  for (let i = 0; i < bytes.length; i += 8192) binario += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binario);
}

/** Texto de una copia → foto. Falla si no es una imagen. */
export async function deTexto(texto) {
  const bytes = Uint8Array.from(atob(texto), (letra) => letra.charCodeAt(0));
  const tipo = await tipoDeImagen(new Blob([bytes]));
  const foto = new Blob([bytes], { type: tipo ?? "" });
  await revisarFoto(foto);
  return foto;
}

export function crearFotosMemoria() {
  const fotos = new Map();
  return {
    vaciar: async () => fotos.clear(),
    guardar: async (id, foto) => void fotos.set(id, foto),
    leer: async (id) => fotos.get(id) ?? null,
    borrar: async (id) => void fotos.delete(id),
    listar: async () => [...fotos.keys()],
  };
}

const esperar = (peticion) =>
  new Promise((resolver, rechazar) => {
    peticion.onsuccess = () => resolver(peticion.result);
    peticion.onerror = () => rechazar(peticion.error);
  });

export function crearFotosNavegador(base = BASE) {
  let abierta;
  const abrir = () => {
    abierta ??= new Promise((resolver, rechazar) => {
      const peticion = indexedDB.open(base, 1);
      peticion.onupgradeneeded = () => peticion.result.createObjectStore(TABLA);
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    }).catch((error) => {
      abierta = null; // Permite volver a intentarlo.
      throw error;
    });
    return abierta;
  };
  /** Espera a que la operación esté escrita de verdad, no solo pedida. */
  const escribir = async (accion) => {
    const operacion = (await abrir()).transaction(TABLA, "readwrite");
    accion(operacion.objectStore(TABLA));
    await new Promise((resolver, rechazar) => {
      operacion.oncomplete = resolver;
      operacion.onabort = operacion.onerror = () => rechazar(operacion.error);
    });
  };
  const leer = async (accion) => esperar(accion((await abrir()).transaction(TABLA).objectStore(TABLA)));
  return {
    async guardar(id, foto) {
      // Pide al navegador que no borre los datos si le falta espacio. Puede decir que no.
      navigator.storage?.persist?.().catch(() => {});
      await escribir((tabla) => tabla.put(foto, id));
    },
    leer: async (id) => (await leer((tabla) => tabla.get(id))) ?? null,
    borrar: (id) => escribir((tabla) => tabla.delete(id)),
    listar: () => leer((tabla) => tabla.getAllKeys()),
    vaciar: () => escribir((tabla) => tabla.clear()),
  };
}
