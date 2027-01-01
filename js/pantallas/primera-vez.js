// Primer inicio de sesión en un dispositivo: con qué datos se empieza. No se mezcla ni se borra nada sin
// preguntar. Lo que se decide aquí lo hace js/datos/cuenta.js.
import { crear, crearBoton } from "../dom.js";
import { formatearFecha } from "./comunes.js";
import { crearCuadroEntrada } from "./cuadros.js";
import { confirmar } from "./editor.js";
import { descargar } from "./exportar.js";
import { mostrarError, mostrarMensaje, ocultarMensajes } from "./mensajes.js";

const contar = (cantidad, uno, varios = `${uno}s`) => `${cantidad} ${cantidad === 1 ? uno : varios}`;

/** Un resumen de js/datos/cuenta.js, en una lista. */
function crearResumen(titulo, { tareas, objetivos, otros, dias, imagenes, ultimoDia }, donde) {
  const lineas = [
    contar(tareas, "tarea"),
    contar(objetivos, "objetivo"),
    contar(otros, "cosa más", "cosas más") + " en listas y módulos",
    contar(dias, "día") + " con algo apuntado",
  ];
  return crear(
    "section",
    { class: "resumen-datos" },
    crear("h2", {}, titulo),
    crear("p", { class: "texto-suave" }, ultimoDia ? `Usado por última vez el ${formatearFecha(ultimoDia)}.` : "Sin ningún día marcado."),
    crear("ul", {}, ...lineas.map((linea) => crear("li", {}, linea))),
    imagenes ? crear("p", { class: "texto-suave" }, donde === "aqui" ? `Tus ${contar(imagenes, "imagen propia", "imágenes propias")} no se suben: siguen solo en este dispositivo.` : `${contar(imagenes, "imagen propia", "imágenes propias")} en otro dispositivo.`) : "",
  );
}

/** `alEmpezar(ruta)`: entra en la app. `alSalir`: la sesión se ha cerrado. */
export async function mostrarPrimeraVez(contenedor, cuenta, { alEmpezar, alSalir }) {
  ocultarMensajes();
  const tarjeta = crear("section", { class: "tarjeta entrada entrada--formulario" });
  const poner = (titulo, ...hijos) => tarjeta.replaceChildren(crear("h1", { tabindex: "-1" }, titulo), ...hijos);
  contenedor.replaceChildren(crearCuadroEntrada(), tarjeta);
  if (!cuenta.actual()) {
    poner("Empezar con tu cuenta", crear("p", {}, "Primero inicia sesión."), crear("a", { class: "boton", href: "#/iniciar-sesion" }, "Iniciar sesión"));
    return;
  }
  if (cuenta.lista()) {
    poner("Empezar con tu cuenta", crear("p", {}, "Tu cuenta ya está lista en este dispositivo."), crear("a", { class: "boton", href: "#/inicio" }, "Ir a Inicio"));
    return;
  }

  const salir = crearBoton("Cancelar y cerrar sesión", async () => {
    await cuenta.salir();
    alSalir();
  }, "boton boton--secundario");
  const estado = crear("p", { role: "status" }, "Mirando qué hay en tu cuenta…");
  poner("Empezar con tu cuenta", estado);

  /** Hace lo elegido, contando por dónde va. */
  async function empezar(con, texto, destino = "#/inicio") {
    const aviso = crear("p", { role: "status" }, texto);
    const barra = crear("progress", { class: "barra", "aria-label": texto });
    poner("Empezar con tu cuenta", aviso, barra, crear("p", { class: "texto-suave" }, "No cierres esta página."));
    try {
      await cuenta.empezarCon(con, (hechos, total) => {
        barra.max = total;
        barra.value = hechos;
      });
      alEmpezar(destino);
      if (con === "aqui") mostrarMensaje("Hecho: tu cuenta tiene lo mismo que este dispositivo.");
    } catch {
      if (!cuenta.lista()) {
        pintarFallo();
        return;
      }
      alEmpezar(destino);
      mostrarError("Se ha cortado a medias. Lo tienes todo en este dispositivo y Cauce seguirá subiéndolo.");
    }
  }

  function pintarFallo(error) {
    const texto = error?.tipo === "antigua" ? "Hay una versión nueva de Cauce. Recarga la página para entrar en tu cuenta." : "No he podido hablar con tu cuenta. No se ha cambiado nada.";
    poner(
      "Empezar con tu cuenta",
      crear("p", { role: "alert" }, texto),
      crear("div", { class: "botones" }, crearBoton("Reintentar", () => mostrarPrimeraVez(contenedor, cuenta, { alEmpezar, alSalir })), salir),
    );
  }

  const crearDescarga = (donde, texto) =>
    crearBoton(
      texto,
      async () => {
        try {
          descargar(await cuenta.copiaDe(donde), `cauce-copia-${donde === "aqui" ? "dispositivo" : "cuenta"}.json`, "application/json");
          mostrarMensaje("Copia descargada. Guárdala en un sitio seguro: no va cifrada.");
        } catch {
          mostrarError("No he podido preparar la copia. Vuelve a intentarlo.");
        }
      },
      "boton boton--secundario",
    );

  let mirada;
  try {
    mirada = await cuenta.mirarPrimeraVez();
  } catch (error) {
    pintarFallo(error);
    return;
  }
  if (!tarjeta.isConnected) return;
  const { caso, aqui, enCuenta } = mirada;
  if (caso === "nueva") return empezar("nada", "Preparando tu cuenta…", "#/primeros-pasos");
  if (caso === "bajar") return empezar("cuenta", "Bajando tus datos…");

  if (caso === "subir") {
    poner(
      "¿Subo a tu cuenta lo que tienes aquí?",
      crear("p", {}, "Tu cuenta está vacía. Si lo subes, lo tendrás también en tus otros dispositivos."),
      crearResumen("En este dispositivo", aqui, "aqui"),
      crear(
        "div",
        { class: "botones" },
        crearBoton("Sí, súbelo", () => empezar("aqui", "Subiendo tus datos…")),
        crearBoton("No, empezar de cero", () => empezar("nada", "Preparando tu cuenta…", "#/primeros-pasos"), "boton boton--secundario"),
      ),
      crear("p", { class: "texto-suave" }, "Si empiezas de cero, lo de aquí no se borra: vuelve a estar al cerrar sesión."),
      crear("div", { class: "botones" }, crearDescarga("aqui", "Descargar una copia"), salir),
    );
  } else {
    poner(
      "¿Con qué datos sigues?",
      crear("p", {}, "Hay datos en los dos sitios. No los mezclo: elige unos."),
      crearResumen("En tu cuenta", enCuenta, "cuenta"),
      crear("div", { class: "botones" }, crearBoton("Usar los de mi cuenta", () => empezar("cuenta", "Bajando tus datos…")), crearDescarga("cuenta", "Descargar una copia")),
      crear("p", { class: "texto-suave" }, "Lo de este dispositivo no se borra: vuelve a estar al cerrar sesión."),
      crearResumen("En este dispositivo", aqui, "aqui"),
      crear(
        "div",
        { class: "botones" },
        crearBoton("Usar los de este dispositivo", async () => {
          const seguro = await confirmar("¿Sustituir lo de tu cuenta?", "Lo que hay ahora en tu cuenta se cambia por lo de este dispositivo, también en los demás. Guardo aquí una copia de lo anterior, pero mejor descárgala antes.", "Sustituir");
          if (seguro) empezar("aqui", "Subiendo tus datos…");
        }),
        crearDescarga("aqui", "Descargar una copia"),
      ),
      crear("div", { class: "botones" }, salir),
    );
  }
  contenedor.querySelector("h1")?.focus({ preventScroll: true });
}
