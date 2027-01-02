// Tarjetas de Inicio, al lado y debajo de «Hoy». En Inicio se hace; el icono de ajustes lleva a donde se configura.
import { crear, crearBoton, crearBotonIcono, crearEnlaceIcono } from "../dom.js";
import { contarVasos, textoVasos } from "../modulos/agua.js";
import { buscarModulo, rutaDe } from "../modulos/catalogo.js";
import { formatearDuracion } from "../plan/duracion.js";
import { crearBotonCifras, crearCifra, seVenCifras } from "./cifras.js";
import { crearTarjetaCompra } from "./compra.js";
import { crearCambio, textoCuando } from "./dinero.js";
import { crearVaso } from "./dibujos.js";
import { crearEscala, crearOferta, esEnergiaBaja, NIVELES_ENERGIA } from "./energia.js";
import { crearLectura } from "./lectura.js";
import { intentar, mostrarMensaje } from "./mensajes.js";
import { crearSiguientePaso } from "./proyectos.js";
import { crearFilaRutina, crearMarcarTodo, textoRecuento } from "./rutinas.js";

const HORA_RUTINA_NOCHE = 17; // Desde las 17:00 toca la rutina de noche.

/**
 * Tarjetas de una zona. `vista` guarda lo que se ha abierto mientras se está en Inicio, para que siga igual al
 * recargar: { rutina, libro }. `nivel` es el agua que había antes, para que suba una sola vez.
 * Lo que está sin configurar no lleva tarjeta: sale en una línea al final.
 */
export function crearTarjetas(almacen, dia, ids, vista, recargar) {
  return ids
    .filter((id) => id === "compra" || !dia.sinConfigurar.includes(id))
    .filter((id) => id !== "skincare" || dia.skincare.length) // Si hoy no toca, lo dice la línea del final.
    .map((id) => {
      const modulo = buscarModulo(id);
      const ajustes = crearEnlaceIcono("ajustes", `Configurar ${modulo.nombre}`, rutaDe(modulo));
      ajustes.dataset.foco = `abrir-${id}`;
      return crear(
        "section",
        { class: `tarjeta vistazo vistazo--${id}`, "aria-labelledby": `titulo-${id}` },
        crear("div", { class: "vistazo__cabecera" }, crear("h2", { id: `titulo-${id}` }, modulo.nombre), ajustes),
        ...TARJETAS[id](almacen, dia, { vista, recargar }),
      );
    });
}

/** Vuelve a pintar y enseña el mensaje con «Deshacer». `cambio` es null si se ha cancelado. */
export function avisar(cambio, recargar, foco) {
  if (!cambio) return;
  recargar(foco);
  mostrarMensaje(cambio.mensaje, async () => {
    await cambio.deshacer();
    recargar(foco);
  });
}

const crearTexto = (texto) => crear("p", { class: "texto-suave" }, texto);
const crearEnlace = (texto, href) => crear("a", { class: "enlace-suelto", href }, texto);

/** Botón discreto, para lo que no es la acción principal de la tarjeta. */
function crearSecundario(texto, foco, alPulsar) {
  const boton = crearBoton(texto, alPulsar, "boton-texto");
  boton.dataset.foco = foco;
  return boton;
}

function crearSumar(etiqueta, foco, accion, recargar, icono = "sumar") {
  const boton = crearBotonIcono(icono, etiqueta, async () => {
    boton.disabled = true; // Dos toques seguidos no son dos acciones.
    try {
      avisar(await accion(), recargar, foco);
    } finally {
      boton.disabled = false;
    }
  });
  boton.classList.add("redondo", ...(icono === "restar" ? ["redondo--suave"] : []));
  boton.dataset.foco = foco[0];
  return boton;
}

// --- Qué enseña cada una: una lista de nodos.

const TARJETAS = {
  agua(almacen, { fecha, vasos }, { vista, recargar }) {
    const llenos = contarVasos(vasos);
    const parte = llenos / vasos.length;
    const dibujo = crearVaso(parte, vista.nivel);
    vista.nivel = parte;
    const cambiar = (accion, mensaje, alReves) => async () => {
      let indice = null;
      if (!(await intentar(async () => (indice = await accion()))) || indice === null) return null;
      return { mensaje, deshacer: () => almacen.marcarVaso(fecha, indice, alReves) };
    };
    const sumar = cambiar(() => almacen.sumarVaso(fecha), "Un vaso más.", false);
    const quitar = cambiar(() => almacen.quitarVaso(fecha), "Un vaso menos.", true);
    // Con todos los vasos no se suma: la app no anima a beber más.
    const lleno = llenos === vasos.length;
    const vaso = crearBoton(dibujo, async () => {
      vaso.disabled = true;
      avisar(await sumar(), recargar, ["sumar-agua", "quitar-agua"]);
      vaso.disabled = false;
    }, "vistazo__vaso");
    vaso.setAttribute("aria-label", "Beber un vaso");
    vaso.tabIndex = -1; // Con el teclado ya está el +, que hace lo mismo.
    vaso.disabled = lleno;
    return [
      crear(
        "div",
        { class: "vistazo__agua" },
        vaso,
        crear("p", {}, textoVasos(llenos, vasos.length)),
        llenos ? crearSumar("Quitar el último vaso", ["quitar-agua", "sumar-agua"], quitar, recargar, "restar") : "",
        lleno ? "" : crearSumar("Sumar un vaso de agua", ["sumar-agua", "quitar-agua"], sumar, recargar),
      ),
    ];
  },

  energia(almacen, dia, { recargar }) {
    const { energia } = dia;
    return [
      crearTexto(energia ? `${energia} de 5, ${NIVELES_ENERGIA[energia - 1].toLowerCase()}` : "¿Cómo estás hoy? Sin marcar"),
      crearEscala(almacen, dia, recargar),
      ...(esEnergiaBaja(energia) && dia.aligerar ? crearOferta(almacen, dia.aligerar, recargar) : []),
    ];
  },

  skincare(almacen, { fecha, skincare }, { vista, recargar }) {
    const deMomento = (momento) => skincare.filter((paso) => paso.momento === momento);
    const queToca = vista.rutina ?? (new Date().getHours() < HORA_RUTINA_NOCHE ? "manana" : "noche");
    const momento = deMomento(queToca).length ? queToca : skincare[0].momento;
    const otro = momento === "manana" ? "noche" : "manana";
    const pasos = deMomento(momento);
    const nombre = momento === "manana" ? "Mañana" : "Noche";
    return [
        crearTexto([nombre, textoRecuento(pasos)].filter(Boolean).join(", ")),
        crear("ul", { class: "lista" }, ...pasos.map((paso) => crearFilaRutina(almacen, fecha, paso, recargar))),
        crear(
          "div",
          { class: "botones" },
          crearMarcarTodo(almacen, fecha, pasos, nombre, recargar),
          deMomento(otro).length
            ? crearSecundario(`Ver la de ${otro === "manana" ? "mañana" : "noche"}`, "otra-rutina", () => {
                vista.rutina = otro;
                recargar(["otra-rutina"]);
              })
            : "",
        ),
    ];
  },

  libros(almacen, { apuntes: { libros } }, { vista, recargar }) {
    if (!libros.length) return [crearTexto("Ningún libro empezado"), crearEnlace("Elegir un libro", "#/libros")];
    return [crearLectura(almacen, libros, vista, recargar)];
  },

  proyectos(almacen, { apuntes: { proyectos }, proyectosAparte: { ideas, enPausa } }, { recargar }) {
    const aparte = [ideas ? `${ideas} en idea` : "", enPausa ? `${enPausa} en pausa` : ""].filter(Boolean).join(" y ");
    if (!proyectos.length) return [crearTexto("Ninguno en marcha"), crearEnlace(aparte || "Elegir un proyecto", "#/modulo/proyectos")];
    return [
        crear(
          "ul",
          { class: "lista" },
          ...proyectos.map((proyecto) => {
            const { titulo, hechosTotal, minutosTotal } = proyecto;
            const horas = minutosTotal ? `${formatearDuracion(hechosTotal)} de ${formatearDuracion(minutosTotal)}` : "";
            return crear("li", { class: "paso" }, crear("p", { class: "paso__proyecto" }, titulo, horas ? crear("span", { class: "texto-suave" }, ` · ${horas}`) : ""), crearSiguientePaso(almacen, proyecto, recargar));
          }),
        ),
        aparte ? crearEnlace(aparte, "#/modulo/proyectos") : "",
    ];
  },

  dinero(almacen, { dinero: { total, cambio, dia }, fecha }, { recargar }) {
    const visibles = seVenCifras(almacen);
    return [
      crear("p", { class: "dinero__gastos" }, crearCifra(visibles, total)),
      crearCambio(cambio, visibles),
      dia ? crearTexto(textoCuando(dia, fecha)) : "",
      crear("div", { class: "botones" }, crearBotonCifras(almacen, () => recargar(["cifras"]))),
    ];
  },

  compra: (almacen, { compra }, { recargar }) => crearTarjetaCompra(almacen, compra, recargar),
};
