// Imágenes propias (portadas y las del tablero): elegirlas, reducirlas y enseñarlas. No salen nunca del dispositivo.
import { crear } from "../dom.js";
import { tipoDeImagen } from "../datos/fotos.js";
import { mostrarError } from "./mensajes.js";

const ARCHIVO_MAXIMO = 40 * 1024 * 1024;
const CALIDAD = 0.85;
export const TAMANO_PIEZA = 1200;
export const TAMANO_PORTADA = 400;
const AVISO_FOTOS = "No sale de este dispositivo. Cauce la reduce y le quita la ubicación y los demás datos.";

/**
 * Vuelve a dibujar la foto a un tamaño menor y la guarda como JPG. Al redibujarla se pierden
 * la ubicación y los demás datos que lleva dentro.
 */
async function reducir(archivo, maximo) {
  if (archivo.size > ARCHIVO_MAXIMO || !(await tipoDeImagen(archivo))) throw new Error("Tipo no admitido.");
  const imagen = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  const escala = Math.min(1, maximo / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.max(1, Math.round(imagen.width * escala));
  lienzo.height = Math.max(1, Math.round(imagen.height * escala));
  const pincel = lienzo.getContext("2d");
  pincel.fillStyle = "#fffdf9"; // Lo transparente de un PNG quedaría negro.
  pincel.fillRect(0, 0, lienzo.width, lienzo.height);
  pincel.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  const foto = await new Promise((resolver) => lienzo.toBlob(resolver, "image/jpeg", CALIDAD));
  if (!foto) throw new Error("No se ha podido reducir.");
  return foto;
}

/** Campo para elegir una foto. `leer` devuelve la foto ya reducida, o null si no se ha elegido o no vale. */
export function crearCampoFoto(etiqueta, maximo) {
  let foto = null;
  const error = crear("p", { class: "formulario__error", role: "alert" });
  const muestra = crear("img", { class: "foto-muestra", alt: "Así se verá", hidden: "" });
  const entrada = crear("input", { class: "campo", type: "file", id: "campo-foto", accept: "image/jpeg,image/png,image/webp", "aria-describedby": "ayuda-foto" });
  let pendiente = Promise.resolve();
  entrada.addEventListener("change", () => {
    pendiente = (async () => {
      foto = null;
      muestra.hidden = true;
      error.textContent = "";
      const [archivo] = entrada.files;
      if (!archivo) return;
      try {
        foto = await reducir(archivo, maximo);
        const direccion = URL.createObjectURL(foto);
        muestra.onload = () => URL.revokeObjectURL(direccion);
        muestra.src = direccion;
        muestra.hidden = false;
      } catch {
        entrada.value = "";
        error.textContent = "No puedo usar ese archivo. Elige una imagen JPG, PNG o WebP.";
      }
    })();
  });
  return {
    nodo: crear("div", {}, crear("label", { class: "etiqueta", for: "campo-foto" }, etiqueta), entrada, crear("p", { class: "texto-suave", id: "ayuda-foto" }, AVISO_FOTOS), error, muestra),
    leer: async () => {
      await pendiente;
      return foto;
    },
  };
}

// Direcciones ya creadas. El identificador de una foto no se reutiliza, así que siguen valiendo.
const direcciones = new Map();

/** Qué poner donde falta una imagen propia: con cuenta, es que se añadió en otro dispositivo. */
export const textoFalta = ({ enCuenta }) => (enCuenta ? "Esta imagen está en tu otro dispositivo" : "La imagen no está en este dispositivo");

/** Dirección de una foto propia, o null si no está en este dispositivo. */
export async function cargarFoto(almacen, foto) {
  if (!direcciones.has(foto)) {
    const blob = await almacen.leerFoto(foto);
    if (!blob) return null;
    if (!direcciones.has(foto)) direcciones.set(foto, URL.createObjectURL(blob));
  }
  return direcciones.get(foto);
}

/** Imagen de una foto guardada. Si ya no está, `alFaltar` devuelve qué poner en su sitio. */
export function crearFoto(almacen, foto, alt, clase, alFaltar) {
  const imagen = crear("img", { class: clase, alt, loading: "lazy" });
  if (direcciones.has(foto)) imagen.src = direcciones.get(foto);
  else {
    cargarFoto(almacen, foto).then((direccion) => {
      if (direccion) imagen.src = direccion;
      else imagen.replaceWith(alFaltar());
    });
  }
  return imagen;
}

/** Guarda algo con foto. Si falla, casi siempre es por falta de espacio. */
export async function guardarConFoto(accion) {
  try {
    await accion();
    return true;
  } catch {
    mostrarError("No he podido guardarlo. Puede que no quede espacio en el navegador. Lo demás sigue como estaba.");
    return false;
  }
}
