// La sesión: entrar, salir y cambiar la contraseña con Supabase Auth. Sin DOM.
// La librería solo se descarga cuando hace falta: sin cuenta, la app no la usa.
const LIBRERIA = "js/externos/supabase-js/supabase-2.121.0.js";
const CLAVE_SESION = "cauce:sesion"; // Lo demás que guarda la librería empieza igual.

export const CONTRASENA_MINIMA = 8;
const ESPERA_MAXIMA = 20_000;

/** Una petición que no contesta se da por perdida: si no, se quedaría sin sincronizar para siempre. */
const pedirConTope = (direccion, opciones = {}) => fetch(direccion, { ...opciones, signal: opciones.signal ?? AbortSignal.timeout(ESPERA_MAXIMA) });

/** Error con un texto que se puede enseñar. `tipo`: "conexion", "datos", "caducada" u "otro". */
export class ErrorSesion extends Error {
  constructor(tipo, texto) {
    super(texto);
    this.name = "ErrorSesion";
    this.tipo = tipo;
  }
}

const TEXTOS = {
  conexion: "No hay conexión con el servidor. Vuelve a intentarlo en un momento.",
  espera: "Demasiados intentos. Espera unos minutos y vuelve a probar.",
  enlace: "Este enlace ya no sirve. Pide otro y ábrelo en este mismo navegador.",
  caducada: "Tu sesión ha caducado. Entra otra vez.",
  otro: "No he podido hacerlo. Vuelve a intentarlo.",
};

/** La librería no llega como módulo: se carga con una etiqueta y deja `supabase` en la página. */
export function cargarLibreria() {
  if (globalThis.supabase?.createClient) return Promise.resolve(globalThis.supabase);
  return new Promise((resolver, rechazar) => {
    const etiqueta = document.createElement("script");
    etiqueta.src = LIBRERIA;
    etiqueta.onload = () => resolver(globalThis.supabase);
    etiqueta.onerror = () => {
      etiqueta.remove(); // Permite volver a intentarlo.
      rechazar(new ErrorSesion("conexion", TEXTOS.conexion));
    };
    document.head.append(etiqueta);
  });
}

/** Claves de localStorage que empiezan así. */
export const clavesDe = (guardado, principio) =>
  Array.from({ length: guardado.length }, (_, indice) => guardado.key(indice)).filter((clave) => clave.startsWith(principio));

const esDeConexion = ({ name, status }) => name === "AuthRetryableFetchError" || name === "TypeError" || status >= 500;

/** Convierte un error de la librería en uno que se pueda enseñar, sin decir si un correo existe. */
function traducir(error, textoDatos = TEXTOS.otro) {
  if (error instanceof ErrorSesion) return error;
  if (esDeConexion(error)) return new ErrorSesion("conexion", TEXTOS.conexion);
  if (error.status === 429) return new ErrorSesion("otro", TEXTOS.espera);
  if (error.name === "AuthSessionMissingError") return new ErrorSesion("caducada", TEXTOS.caducada);
  if (error.code === "same_password") return new ErrorSesion("datos", "Elige una contraseña distinta de la que tenías.");
  if (error.code === "weak_password") return new ErrorSesion("datos", "Esa contraseña es fácil de adivinar. Prueba con una más larga.");
  return new ErrorSesion("datos", textoDatos);
}

const aUsuario = ({ id, email }) => ({ id, correo: email });

/** `guardado`: localStorage. `cargar`: devuelve la librería; se cambia en las pruebas. */
export function crearSesion({ url, clave, guardado, cargar = cargarLibreria }) {
  let pendiente = null;

  /** El cliente de Supabase. Hay uno solo por página. */
  function cliente() {
    pendiente ??= cargar()
      .then(({ createClient }) =>
        createClient(url, clave, {
          // `detectSessionInUrl`: el enlace del correo lo lee js/app.js, que sabe qué hacer con las rutas «#/».
          auth: { flowType: "pkce", detectSessionInUrl: false, persistSession: true, autoRefreshToken: true, storageKey: CLAVE_SESION, storage: guardado },
          global: { fetch: pedirConTope },
        }),
      )
      .catch((error) => {
        pendiente = null;
        throw error;
      });
    return pendiente;
  }

  /** Hace algo con la librería y devuelve sus datos, o lanza un `ErrorSesion`. */
  async function pedir(accion, textoDatos) {
    let respuesta;
    try {
      respuesta = await accion((await cliente()).auth);
    } catch (error) {
      throw traducir(error, textoDatos);
    }
    if (respuesta.error) throw traducir(respuesta.error, textoDatos);
    return respuesta.data;
  }

  const entrar = async (correo, contrasena) =>
    aUsuario((await pedir((auth) => auth.signInWithPassword({ email: correo, password: contrasena }), "El correo o la contraseña no son correctos.")).user);

  return {
    cliente,
    entrar,

    /** Quién tiene la sesión abierta. Lanza "caducada" si ya no vale y "conexion" si no se puede saber. */
    async usuario() {
      const { session } = await pedir((auth) => auth.getSession());
      if (!session) throw new ErrorSesion("caducada", TEXTOS.caducada);
      return aUsuario(session.user);
    },

    /** Manda el correo para cambiar la contraseña. Responde igual haya o no una cuenta. */
    async pedirEnlace(correo, volverA) {
      try {
        await pedir((auth) => auth.resetPasswordForEmail(correo, { redirectTo: volverA }));
      } catch (error) {
        if (error.tipo === "conexion") throw error;
      }
    },

    /** Cambia por una sesión el código que trae el enlace del correo. Solo vale en el navegador que lo pidió. */
    usarEnlace: async (codigo) => aUsuario((await pedir((auth) => auth.exchangeCodeForSession(codigo), TEXTOS.enlace)).user),

    async cambiarContrasena(nueva) {
      await pedir((auth) => auth.updateUser({ password: nueva }), "No he podido cambiar la contraseña. Prueba con otra.");
    },

    /** Comprueba la contraseña actual antes de algo delicado. */
    async comprobar(correo, contrasena) {
      await pedir((auth) => auth.signInWithPassword({ email: correo, password: contrasena }), "La contraseña actual no es correcta.");
    },

    /** Solo con las altas abiertas. Responde igual si el correo ya tenía cuenta. */
    async crearCuenta(correo, contrasena, volverA) {
      await pedir((auth) => auth.signUp({ email: correo, password: contrasena, options: { emailRedirectTo: volverA } }), "No he podido crear la cuenta. Revisa el correo y la contraseña.");
    },

    /** Cierra la sesión solo en este dispositivo. Sin conexión también sale de aquí. */
    async salir() {
      try {
        const { auth } = await cliente();
        auth.stopAutoRefresh();
        await auth.signOut({ scope: "local" });
      } catch {
        // Da igual: lo que cuenta es que aquí no quede nada.
      }
      for (const clave of clavesDe(guardado, CLAVE_SESION)) guardado.removeItem(clave);
    },
  };
}
