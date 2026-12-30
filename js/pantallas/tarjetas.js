// Tarjetas de «De un vistazo». En Inicio se hace; el icono de ajustes lleva a donde se configura.
import { crear, crearBoton, crearBotonIcono, crearEnlaceIcono } from "../dom.js";
import { contarVasos, textoVasos } from "../modulos/agua.js";
import { buscarModulo, rutaDe } from "../modulos/catalogo.js";
import { formatearDuracion } from "../plan/duracion.js";
import { deClave } from "../plan/fechas.js";
import { contarMarcadas } from "../plan/rutinas.js";
import { crearTarjetaCompra } from "./compra.js";
import { FIGURAS } from "../modulos/colecciones.js";
import { crearDeportista, crearVaso } from "./dibujos.js";
import { crearEscala, NIVELES_ENERGIA } from "./energia.js";
import { crearLectura } from "./lectura.js";
import { intentar, mostrarMensaje } from "./mensajes.js";
import { abrirApunte } from "./paneles.js";
import { crearSiguientePaso } from "./proyectos.js";
import { crearFilaRutina, crearMarcarTodo, textoRecuento } from "./rutinas.js";
import { crearMarcable } from "./tu-dia.js";

const HORA_RUTINA_NOCHE = 17; // Desde las 17:00 toca la rutina de noche.
const SUPLEMENTOS_A_LA_VISTA = 5; // Con más, solo salen los que quedan por tomar.

const formatoDia = new Intl.DateTimeFormat("es-ES", { weekday: "long" });

/**
 * `vista` guarda lo que se ha abierto en las tarjetas mientras se está en Inicio, para que siga
 * igual al recargar: { todosLosSuplementos, rutina, libro }. `nivel` y `gesto` dicen qué dibujo se
 * tiene que mover una vez: el agua que había antes y el deporte recién marcado.
 */
export function crearTarjetas(almacen, dia, vista, recargar) {
  return dia.tarjetas.map((id) => {
    const modulo = buscarModulo(id);
    const vacia = dia.sinConfigurar.includes(id) && id !== "compra";
    const { ancho = "", partes } = vacia
      ? { partes: [crear("p", { class: "texto-suave" }, "Sin configurar"), crear("a", { class: "enlace-suelto", href: rutaDe(modulo), "aria-label": `Configurar ${modulo.nombre}` }, "Configurar")] }
      : TARJETAS[id](almacen, dia, { vista, recargar });
    const ajustes = crearEnlaceIcono("ajustes", `Configurar ${modulo.nombre}`, rutaDe(modulo));
    ajustes.dataset.foco = `abrir-${id}`;
    return crear(
      "li",
      { class: `vistazo__tarjeta ${ancho && `vistazo__tarjeta--${ancho}`}` },
      crear("div", { class: "vistazo__cabecera" }, crear("h3", {}, modulo.nombre), ajustes),
      ...partes,
    );
  });
}

/** Vuelve a pintar y enseña el mensaje con «Deshacer». `cambio` es null si se ha cancelado. */
function avisar(cambio, recargar, foco) {
  if (!cambio) return;
  recargar(foco);
  mostrarMensaje(cambio.mensaje, async () => {
    await cambio.deshacer();
    recargar(foco);
  });
}

const crearTexto = (texto) => crear("p", { class: "texto-suave" }, texto);
const crearEnlace = (texto, href) => crear("a", { class: "enlace-suelto", href }, texto);

/** «¿Qué figura prefieres?». Se pregunta una vez en la tarjeta y se cambia en el apartado de Deporte. */
export function crearElegirFigura(almacen, figura, alElegir) {
  const botones = FIGURAS.map(({ id, nombre }) => {
    const boton = crearBoton(nombre, async () => {
      if (await intentar(() => almacen.elegirFigura(id))) alElegir(id);
    }, "opcion");
    boton.dataset.foco = `figura-${id}`;
    boton.setAttribute("aria-pressed", String(id === figura));
    return boton;
  });
  return crear("div", { role: "group", "aria-label": "Figura de deporte" }, crear("p", { class: "etiqueta" }, "¿Qué figura prefieres?"), crear("div", { class: "botones" }, ...botones));
}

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
  boton.classList.add("vistazo__mas");
  boton.dataset.foco = foco[0];
  return boton;
}

// --- Qué enseña cada una. `ancho`: "lista" para las que llevan una lista, "entera" para la energía.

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
    return {
      partes: [
        crearTexto(textoVasos(llenos, vasos.length)),
        crear(
          "div",
          { class: "vistazo__agua" },
          vaso,
          llenos ? crearSumar("Quitar el último vaso", ["quitar-agua", "sumar-agua"], quitar, recargar, "restar") : "",
          lleno ? "" : crearSumar("Sumar un vaso de agua", ["sumar-agua", "quitar-agua"], sumar, recargar),
        ),
      ],
    };
  },

  energia(almacen, dia, { recargar }) {
    const { energia } = dia;
    return {
      ancho: "entera",
      partes: [crearTexto(energia ? `${energia} de 5, ${NIVELES_ENERGIA[energia - 1].toLowerCase()}` : "¿Cómo estás hoy? Sin marcar"), crearEscala(almacen, dia, recargar)],
    };
  },

  deporte(almacen, { fecha, actividades, apuntes: { deporte }, proximoDeporte, figura }, { vista, recargar }) {
    const deHoy = actividades.filter(({ modulo }) => modulo === "deporte");
    const { gesto } = vista;
    vista.gesto = false;
    const tipoDe = (clave) => deporte.find(({ id }) => clave === `deporte:${id}`)?.tipo;
    const marcar = (clave) => async (hecha) => {
      await almacen.marcarActividad(fecha, clave, hecha);
      vista.gesto = hecha;
    };
    // Una sola figura: la de lo primero que falta hoy o, si hoy no toca, la de lo próximo, más suave.
    const actual = deHoy.find(({ hecha }) => !hecha) ?? deHoy.at(-1);
    const tipo = actual ? tipoDe(actual.clave) : proximoDeporte?.tipo;
    const conFigura = tipo && figura && figura !== "ninguna";
    const clase = actual ? (gesto ? "deportista--gesto" : "") : "deportista--proximo";
    const ids = new Set(deHoy.map(({ clave }) => clave));
    const apuntarOtro = async () => {
      // Lo que toca hoy va primero, para apuntarlo sin buscar.
      const toca = ({ id }) => ids.has(`deporte:${id}`);
      avisar(await abrirApunte(almacen, "deporte", [...deporte.filter(toca), ...deporte.filter((uno) => !toca(uno))]), recargar, ["otro-deporte"]);
    };
    return {
      ancho: "lista",
      partes: [
        crear(
          "div",
          { class: "vistazo__deporte" },
          crear(
            "div",
            {},
            deHoy.length
              ? crear("ul", { class: "lista" }, ...deHoy.map((actividad) => crearMarcable(actividad, `tarjeta-${actividad.clave}`, "", marcar(actividad.clave), recargar)))
              : crearTexto(proximoDeporte ? `Hoy no toca. Próximo: ${formatoDia.format(deClave(proximoDeporte.fecha))}, ${proximoDeporte.titulo.toLowerCase()}` : "Hoy no toca"),
          ),
          conFigura ? crearDeportista(tipo, figura, clase) : "",
        ),
        figura ? "" : crearElegirFigura(almacen, figura, () => recargar(["otro-deporte"])),
        crearSecundario(deHoy.length ? "He hecho otro tiempo" : "Apuntar algo suelto", "otro-deporte", apuntarOtro),
      ],
    };
  },

  suplementos(almacen, dia, { vista, recargar }) {
    const { suplementos, reposiciones, modulos } = dia;
    if (!suplementos.length) return { partes: [crearTexto("Hoy no toca ninguno")] };
    const muchos = suplementos.length > SUPLEMENTOS_A_LA_VISTA;
    const visibles = muchos && !vista.todosLosSuplementos ? suplementos.filter(({ hora }) => !hora) : suplementos;
    return {
      ancho: "lista",
      partes: [
        crearTexto(`${contarMarcadas(suplementos)} de ${suplementos.length}`),
        visibles.length
          ? crear("ul", { class: "lista" }, ...visibles.map((suplemento) => crearFilaRutina(almacen, dia.fecha, suplemento, recargar, ["ver-suplementos"])))
          : crear("p", {}, "Ya están todos."),
        // Si los recordatorios están apagados, el aviso de comprar sale aquí.
        ...(modulos.has("renovaciones") ? [] : reposiciones.map(({ nombre, quedan }) => crearTexto(`De «${nombre}» ${quedan === 1 ? "queda 1 toma" : `quedan ${quedan} tomas`}.`))),
        muchos
          ? crearSecundario(vista.todosLosSuplementos ? "Ver solo los que quedan" : "Ver todas", "ver-suplementos", () => {
              vista.todosLosSuplementos = !vista.todosLosSuplementos;
              recargar(["ver-suplementos"]);
            })
          : "",
      ],
    };
  },

  skincare(almacen, { fecha, skincare }, { vista, recargar }) {
    if (!skincare.length) return { partes: [crearTexto("Hoy no toca")] };
    const deMomento = (momento) => skincare.filter((paso) => paso.momento === momento);
    const queToca = vista.rutina ?? (new Date().getHours() < HORA_RUTINA_NOCHE ? "manana" : "noche");
    const momento = deMomento(queToca).length ? queToca : skincare[0].momento;
    const otro = momento === "manana" ? "noche" : "manana";
    const pasos = deMomento(momento);
    const nombre = momento === "manana" ? "Mañana" : "Noche";
    return {
      ancho: "lista",
      partes: [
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
      ],
    };
  },

  libros(almacen, { apuntes: { libros } }, { vista, recargar }) {
    if (!libros.length) return { partes: [crearTexto("Ningún libro empezado"), crearEnlace("Elegir un libro", "#/libros")] };
    return { ancho: "lista", partes: [crearLectura(almacen, libros, vista, recargar)] };
  },

  proyectos(almacen, { apuntes: { proyectos }, proyectosAparte: { ideas, enPausa } }, { recargar }) {
    const aparte = [ideas ? `${ideas} en idea` : "", enPausa ? `${enPausa} en pausa` : ""].filter(Boolean).join(" y ");
    if (!proyectos.length) return { partes: [crearTexto("Ninguno en marcha"), crearEnlace(aparte || "Elegir un proyecto", "#/modulo/proyectos")] };
    return {
      ancho: "lista",
      partes: [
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
      ],
    };
  },

  compra: (almacen, { compra }, { recargar }) => ({ ancho: "lista", partes: crearTarjetaCompra(almacen, compra, recargar) }),
};
