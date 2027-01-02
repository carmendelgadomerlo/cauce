// Pantallas de la cuenta: iniciar sesión, recuperar la contraseña y crear cuenta. Y su apartado en Ajustes.
import { ALTAS_ABIERTAS } from "../datos/conexion.js";
import { CONTRASENA_MINIMA } from "../datos/sesion.js";
import { crear, crearBoton } from "../dom.js";
import { crearVolver } from "./comunes.js";
import { crearCuadroEntrada } from "./cuadros.js";
import { abrirVentana, confirmar } from "./editor.js";
import { mostrarError, mostrarMensaje, ocultarMensajes } from "./mensajes.js";

export const EN_PRUEBAS = "Cauce está en pruebas: todavía no se pueden crear cuentas nuevas.";

/** Dirección a la que vuelven los enlaces del correo: la app, sin ruta. */
const volverA = () => location.origin + location.pathname;

/** Campo de correo o de contraseña. `autocomplete` es lo que usan los gestores de contraseñas. */
function crearCampo(id, etiqueta, atributos, ayuda) {
  const entrada = crear("input", { class: "campo", id, name: id, required: "", ...(ayuda ? { "aria-describedby": `ayuda-${id}` } : {}), ...atributos });
  return { entrada, nodo: crear("div", {}, crear("label", { class: "etiqueta", for: id }, etiqueta), entrada, ayuda ? crear("p", { class: "texto-suave", id: `ayuda-${id}` }, ayuda) : "") };
}
const crearCorreo = () => crearCampo("correo", "Correo", { type: "email", autocomplete: "username", autocapitalize: "none", spellcheck: "false", maxlength: 254 });
const crearContrasena = (id = "contrasena", etiqueta = "Contraseña") => crearCampo(id, etiqueta, { type: "password", autocomplete: "current-password", maxlength: 72 });
const crearContrasenaNueva = () =>
  crearCampo("contrasena-nueva", "Contraseña nueva", { type: "password", autocomplete: "new-password", minlength: CONTRASENA_MINIMA, maxlength: 72 }, `Como mínimo, ${CONTRASENA_MINIMA} caracteres. Mejor una larga que no uses en otro sitio.`);

/** Formulario con su error y su botón. `enviar` hace el trabajo; si falla, se enseña el texto del error. */
export function crearFormulario(hijos, accion, enviar, otros = []) {
  const error = crear("p", { class: "formulario__error", role: "alert" });
  const boton = crear("button", { class: "boton", type: "submit" }, accion);
  const formulario = crear("form", { class: "pila" }, ...hijos, error, crear("div", { class: "botones" }, boton, ...otros));
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (boton.disabled) return;
    error.textContent = "";
    boton.disabled = true;
    try {
      await enviar();
    } catch (fallo) {
      // Solo se enseñan los textos propios, nunca lo que diga un error cualquiera.
      error.textContent = fallo.name === "ErrorSesion" ? fallo.message : "No he podido hacerlo. Vuelve a intentarlo.";
    }
    boton.disabled = false;
  });
  return formulario;
}

/** Pantalla con el cuadro de la Entrada y una tarjeta. */
function montar(contenedor, titulo, ...hijos) {
  ocultarMensajes();
  contenedor.replaceChildren(
    crearCuadroEntrada(),
    crear("section", { class: "tarjeta entrada entrada--formulario" }, crear("h1", { tabindex: "-1" }, titulo), ...hijos),
  );
}
const crearEnlace = (href, texto) => crear("a", { class: "enlace-suelto", href }, texto);

/** `alEntrar`: qué hacer cuando la sesión ya está abierta. */
export function mostrarIniciarSesion(contenedor, cuenta, alEntrar) {
  const actual = cuenta.actual();
  const correo = crearCorreo();
  const contrasena = crearContrasena();
  if (actual) {
    // La cuenta de este dispositivo ya se sabe: solo falta la contraseña.
    correo.entrada.value = actual.correo;
    correo.entrada.setAttribute("readonly", "");
  }
  montar(
    contenedor,
    "Iniciar sesión",
    actual ? crear("p", {}, "Entra otra vez para seguir con tu cuenta. Lo que has guardado en este dispositivo sigue aquí.") : "",
    crearFormulario([correo.nodo, contrasena.nodo], "Entrar", async () => {
      await cuenta.entrar(correo.entrada.value.trim(), contrasena.entrada.value);
      await alEntrar();
    }),
    crearEnlace("#/recuperar-contrasena", "He olvidado la contraseña"),
    ALTAS_ABIERTAS ? crearEnlace("#/crear-cuenta", "Crear cuenta") : crear("p", { class: "texto-suave" }, EN_PRUEBAS),
    crearVolver(actual ? "#/inicio" : "#/entrada", actual ? "Inicio" : "la entrada"),
  );
}

export function mostrarRecuperar(contenedor, cuenta) {
  const correo = crearCorreo();
  correo.entrada.value = cuenta.actual()?.correo ?? "";
  const aviso = crear("p", { role: "status" });
  montar(
    contenedor,
    "Recuperar la contraseña",
    crear("p", {}, "Te mando un correo con un enlace para poner otra."),
    crearFormulario([correo.nodo], "Enviar enlace", async () => {
      await cuenta.pedirEnlace(correo.entrada.value.trim(), volverA());
      aviso.textContent = "Si hay una cuenta con ese correo, te llegará un enlace. Ábrelo en este mismo navegador.";
    }),
    aviso,
    crearVolver("#/iniciar-sesion", "Iniciar sesión"),
  );
}

/** `enlace`: lo que traía la dirección del correo (ver js/datos/enlaces.js), o null si se entra a mano. */
export function mostrarNuevaContrasena(contenedor, cuenta, enlace, alEntrar) {
  const pintarFallo = (texto) =>
    montar(contenedor, "Nueva contraseña", crear("p", { role: "alert" }, texto), crearEnlace("#/recuperar-contrasena", "Pedir otro enlace"), crearVolver("#/entrada", "la entrada"));
  if (!enlace?.codigo) return pintarFallo("Este enlace ya no sirve. Pide otro y ábrelo en este mismo navegador.");

  montar(contenedor, "Nueva contraseña", crear("p", { role: "status" }, "Comprobando el enlace…"));
  return enlace.sesion.then(
    (correo) => {
      const suyo = crear("input", { type: "email", name: "correo", autocomplete: "username", hidden: "", readonly: "" });
      suyo.value = correo; // Oculto: así el gestor de contraseñas sabe de qué cuenta es.
      const nueva = crearContrasenaNueva();
      montar(
        contenedor,
        "Nueva contraseña",
        crear("p", {}, `Elige una para ${correo}.`),
        crearFormulario([suyo, nueva.nodo], "Guardar contraseña", async () => {
          await cuenta.ponerContrasena(nueva.entrada.value);
          await alEntrar();
          mostrarMensaje("Contraseña cambiada.");
        }),
      );
      contenedor.querySelector("h1").focus({ preventScroll: true });
    },
    (error) => pintarFallo(error.message),
  );
}

export function mostrarCrearCuenta(contenedor, cuenta) {
  if (!ALTAS_ABIERTAS) {
    montar(contenedor, "Crear cuenta", crear("p", {}, EN_PRUEBAS), crearVolver("#/entrada", "la entrada"));
    return;
  }
  const correo = crearCorreo();
  const contrasena = crearContrasenaNueva();
  const aviso = crear("p", { role: "status" });
  montar(
    contenedor,
    "Crear cuenta",
    crearFormulario([correo.nodo, contrasena.nodo], "Crear cuenta", async () => {
      await cuenta.crearCuenta(correo.entrada.value.trim(), contrasena.entrada.value, `${volverA()}?alta=1`);
      aviso.textContent = "Mira tu correo: te he mandado un enlace para confirmar la cuenta. Después, inicia sesión.";
    }),
    aviso,
    crearVolver("#/iniciar-sesion", "Iniciar sesión"),
  );
}

// --- Apartado de Ajustes

const PENDIENTE = "Guardado aquí. Se subirá cuando haya conexión.";
const INCOMPLETA = "Lo de «Mi dinero» aún no se guarda en tu cuenta: falta actualizar la base de datos. Está en este dispositivo, y lo demás se sincroniza.";
/** Cómo está la sincronización. `pendientes`: cambios sin subir. */
function textoEstado(estado, pendientes) {
  if (estado === "subiendo") return "Sincronizando…";
  if (estado === "caducada") return "Tu sesión ha caducado. Lo que cambies se guarda en este dispositivo y se subirá al entrar otra vez.";
  if (estado === "antigua") return "Hay una versión nueva de Cauce. Recarga la página para seguir sincronizando.";
  if (estado === "conexion") return pendientes ? PENDIENTE : "Sin conexión. Lo último que bajaste está aquí.";
  if (estado === "incompleta") return INCOMPLETA;
  if (estado === "error") return "No he podido sincronizar. Lo tienes guardado aquí y lo volveré a intentar.";
  return pendientes ? "Guardado aquí. Se subirá en unos segundos." : "Todo está al día en tu cuenta.";
}

/** Franja discreta de arriba. Solo sale si hay algo que contar. */
export function mostrarAvisoCuenta(zona, cuenta) {
  const estado = cuenta.lista() ? cuenta.estado() : "al-dia";
  // Mientras se sube no se quita lo que hubiera, para que no parpadee.
  if (estado === "subiendo") return;
  const avisos = {
    conexion: () => (cuenta.pendientes() ? [PENDIENTE] : []),
    caducada: () => ["Tu sesión ha caducado. Lo que cambies se guarda aquí.", crear("a", { class: "enlace-suelto", href: "#/iniciar-sesion" }, "Entrar otra vez")],
    antigua: () => ["Hay una versión nueva de Cauce.", crear("a", { class: "enlace-suelto", href: "" }, "Recargar")],
    incompleta: () => [INCOMPLETA],
    error: () => [textoEstado("error")],
  };
  const hijos = avisos[estado]?.() ?? [];
  zona.hidden = !hijos.length;
  zona.replaceChildren(...hijos);
}

/** `alSalir`: qué hacer cuando la sesión ya está cerrada. `cuantasFotos`: imágenes propias, que no se suben. */
export function crearSeccionCuenta(cuenta, { alSalir, cuantasFotos }) {
  const actual = cuenta.actual();
  const titulo = crear("h2", {}, "Mi cuenta");
  if (!actual) {
    return crear(
      "section",
      { class: "tarjeta" },
      titulo,
      crear("p", {}, "Estás usando Cauce sin cuenta. Tus datos están solo en este navegador."),
      crear("a", { class: "boton", href: "#/iniciar-sesion" }, "Iniciar sesión"),
    );
  }
  const linea = crear("p", { role: "status" }, textoEstado(cuenta.estado(), cuenta.pendientes()));
  const caducada = cuenta.estado() === "caducada";
  const salir = async () => {
    const faltan = await cuenta.antesDeSalir();
    const aviso = [
      faltan ? `Hay ${faltan === 1 ? "un cambio" : `${faltan} cambios`} sin subir. Si sales ahora, se ${faltan === 1 ? "pierde" : "pierden"}.` : "Todo está subido a tu cuenta.",
      "De este dispositivo se borran los datos de la cuenta.",
      cuantasFotos ? "Tus imágenes propias solo están aquí y también se borran: si las quieres, descarga antes una copia." : "",
    ];
    if (!(await confirmar(faltan ? "¿Salir sin subir los cambios?" : "¿Cerrar sesión?", aviso.filter(Boolean).join(" "), faltan ? "Salir y perderlos" : "Cerrar sesión"))) return;
    try {
      await cuenta.salir();
      alSalir();
    } catch {
      mostrarError("No he podido cerrar la sesión. Vuelve a intentarlo.");
    }
  };
  return crear(
    "section",
    { class: "tarjeta" },
    titulo,
    crear("p", { class: "texto-partido" }, actual.correo),
    linea,
    crear(
      "div",
      { class: "botones" },
      caducada
        ? crear("a", { class: "boton", href: "#/iniciar-sesion" }, "Entrar otra vez")
        : crearBoton("Sincronizar ahora", async () => {
            linea.textContent = textoEstado("subiendo");
            await cuenta.sincronizar().catch(() => {});
            linea.textContent = textoEstado(cuenta.estado(), cuenta.pendientes());
          }),
      caducada ? "" : crearBoton("Cambiar contraseña", () => abrirCambiarContrasena(cuenta), "boton boton--secundario"),
      crearBoton("Cerrar sesión", salir, "boton boton--secundario"),
    ),
  );
}

/** «Borrar mi cuenta»: avisa, pide la contraseña y que se marque que se ha entendido. */
export function crearSeccionBorrar(cuenta, alSalir) {
  const abrir = () =>
    abrirVentana("¿Borrar tu cuenta?", (cerrar) => {
      const contrasena = crearContrasena("contrasena-borrar");
      const entendido = crear("input", { class: "tarea__casilla", type: "checkbox", required: "" });
      return crearFormulario(
        [
          crear("p", {}, `Se borra la cuenta ${cuenta.actual().correo} con todo lo que tiene, en todos tus dispositivos. No se puede deshacer. Si quieres guardar algo, descarga antes una copia.`),
          contrasena.nodo,
          crear("label", { class: "casilla" }, entendido, "Entiendo que no se puede recuperar"),
        ],
        "Borrar para siempre",
        async () => {
          await cuenta.borrar(contrasena.entrada.value);
          cerrar();
          alSalir();
          mostrarMensaje("Tu cuenta se ha borrado, con todo lo que tenía.");
        },
        [crearBoton("Cancelar", () => cerrar(), "boton boton--secundario")],
      );
    });
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Borrar mi cuenta"),
    crear("p", {}, "Borra tu cuenta y todo su contenido. Antes te pido la contraseña."),
    crearBoton("Borrar cuenta", abrir, "boton boton--secundario"),
  );
}

function abrirCambiarContrasena(cuenta) {
  return abrirVentana("Cambiar contraseña", (cerrar) => {
    const actual = crearContrasena("contrasena-actual", "Contraseña actual");
    const nueva = crearContrasenaNueva();
    return crearFormulario(
      [actual.nodo, nueva.nodo],
      "Cambiar",
      async () => {
        await cuenta.cambiarContrasena(actual.entrada.value, nueva.entrada.value);
        cerrar();
        mostrarMensaje("Contraseña cambiada.");
      },
      [crearBoton("Cancelar", () => cerrar(), "boton boton--secundario")],
    );
  });
}
