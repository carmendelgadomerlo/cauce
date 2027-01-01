// La cuenta que se usa en este dispositivo. Sin DOM: las pantallas hablan con esto y no con Supabase.
// `cauce:cuenta` = { id, correo }. Se guarda aparte de la sesión: si la sesión caduca, la app sabe de quién
// son los datos y se puede seguir usando.
import { ErrorSesion } from "./sesion.js";

const CLAVE_CUENTA = "cauce:cuenta";

export function crearCuenta({ guardado, sesion }) {
  let caducada = false;

  const actual = () => JSON.parse(guardado.getItem(CLAVE_CUENTA));
  const recordar = (cuenta) => guardado.setItem(CLAVE_CUENTA, JSON.stringify(cuenta));

  /** Apunta quién ha entrado. Si ya había otra cuenta en el dispositivo, antes hay que cerrarla. */
  async function asignar(usuario) {
    const antes = actual();
    if (antes && antes.id !== usuario.id) {
      await sesion.salir();
      caducada = true;
      throw new ErrorSesion("datos", "En este dispositivo está abierta otra cuenta. Ciérrala antes en Ajustes.");
    }
    caducada = false;
    recordar({ ...antes, ...usuario });
  }

  return {
    actual,

    /** Cómo está la cuenta, para contarlo en Ajustes. */
    estado: () => (caducada ? "caducada" : "abierta"),

    /** Comprueba al abrir si la sesión sigue valiendo. Sin conexión no se puede saber, y no pasa nada. */
    async revisar() {
      if (!actual()) return;
      try {
        await sesion.usuario();
        caducada = false;
      } catch (error) {
        if (error.tipo === "caducada") caducada = true;
      }
    },

    async entrar(correo, contrasena) {
      await asignar(await sesion.entrar(correo, contrasena));
    },

    pedirEnlace: (correo, volverA) => sesion.pedirEnlace(correo, volverA),
    crearCuenta: (correo, contrasena, volverA) => sesion.crearCuenta(correo, contrasena, volverA),

    /** Abre la sesión con el código del correo. Devuelve el correo de la cuenta. */
    async usarEnlace(codigo) {
      const usuario = await sesion.usarEnlace(codigo);
      await asignar(usuario);
      return usuario.correo;
    },

    ponerContrasena: (nueva) => sesion.cambiarContrasena(nueva),

    async cambiarContrasena(antes, nueva) {
      await sesion.comprobar(actual().correo, antes);
      await sesion.cambiarContrasena(nueva);
    },

    async salir() {
      await sesion.salir();
      guardado.removeItem(CLAVE_CUENTA);
      caducada = false;
    },
  };
}
