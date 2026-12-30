// Tarjetas de «De un vistazo». El nombre lleva a su apartado y el botón + hace la acción rápida.
import { crear, crearBoton, crearBotonIcono, crearSvg } from "../dom.js";
import { contarVasos, textoVasos } from "../modulos/agua.js";
import { buscarModulo, rutaDe } from "../modulos/catalogo.js";
import { formatearDuracion } from "../plan/duracion.js";
import { contarMarcadas } from "../plan/rutinas.js";
import { crearInsignia, textoRenovacion } from "./plazos.js";
import { intentar, mostrarMensaje } from "./mensajes.js";
import { NIVELES_ENERGIA } from "./energia.js";
import { abrirApunte, abrirEnergia, abrirRutinas } from "./paneles.js";
import { crearRenovacion } from "./renovar.js";

const HORA_RUTINA_NOCHE = 17; // Desde las 17:00 toca la rutina de noche.

export function crearTarjetas(almacen, dia, recargar) {
  return dia.tarjetas.map((id) => {
    const modulo = buscarModulo(id);
    const acabar = (cambio) => {
      // `cambio`: { mensaje, deshacer }, o nada si se ha cancelado.
      if (!cambio) return;
      const foco = [`sumar-${id}`, `abrir-${id}`];
      recargar(foco);
      mostrarMensaje(cambio.mensaje, async () => {
        await cambio.deshacer();
        recargar(foco);
      });
    };
    const sinConfigurar = dia.sinConfigurar.includes(id);
    const tarjeta = sinConfigurar ? { texto: "Sin configurar" } : TARJETAS[id](almacen, dia);
    const { texto, visual = "", etiqueta, accion, enlace } = tarjeta;

    const nombre = crear("a", { class: "vistazo__enlace", href: rutaDe(modulo), "data-foco": `abrir-${id}` }, modulo.nombre);
    const partes = [nombre, crear("p", { class: "texto-suave" }, texto), crear("div", { class: "vistazo__visual" }, visual)];
    if (sinConfigurar || enlace) {
      const destino = sinConfigurar ? "Configurar" : enlace;
      partes.push(crear("a", { class: "vistazo__configurar", href: rutaDe(modulo), "aria-label": `${destino}: ${modulo.nombre}` }, destino));
    } else if (accion) {
      const boton = crearBotonIcono("sumar", etiqueta, async () => {
        boton.disabled = true; // Dos toques seguidos no son dos acciones.
        try {
          acabar(await accion());
        } finally {
          boton.disabled = false;
        }
      });
      boton.classList.add("vistazo__mas");
      boton.dataset.foco = `sumar-${id}`;
      partes.push(boton);
    }
    return crear("li", { class: "vistazo__tarjeta" }, ...partes);
  });
}

// --- Dibujos. Son un adorno: el dato va siempre escrito.

const crearPuntos = (hechos) =>
  crear("span", { class: "puntos", "aria-hidden": "true" }, ...hechos.map((hecho) => crear("span", { class: hecho ? "punto punto--hecho" : "punto" }, hecho ? "✓" : "")));

const crearGotas = (vasos) =>
  crear(
    "span",
    { class: "puntos", "aria-hidden": "true" },
    ...vasos.map((lleno) =>
      crearSvg(
        "svg",
        { class: lleno ? "mini-gota mini-gota--llena" : "mini-gota", viewBox: "0 0 20 26" },
        crearSvg("path", { d: "M10 2C13 8 18 12 18 17a8 8 0 0 1-16 0C2 12 7 8 10 2z" }),
      ),
    ),
  );

function crearMedidor(hechos, total) {
  const relleno = crear("span", {});
  relleno.style.width = `${total ? Math.min(100, (hechos / total) * 100) : 0}%`;
  return crear("span", { class: "medidor", "aria-hidden": "true" }, relleno);
}

const sumar = (lista, campo) => lista.reduce((suma, uno) => suma + uno[campo], 0);

// --- Qué enseña cada una

const TARJETAS = {
  agua(almacen, { fecha, vasos }) {
    const llenos = contarVasos(vasos);
    return {
      texto: textoVasos(llenos, vasos.length),
      visual: crearGotas(vasos),
      etiqueta: "Sumar un vaso de agua",
      // Con todos los vasos no hay +: la app no anima a beber más.
      accion:
        llenos < vasos.length &&
        (async () => {
          let indice = null;
          if (!(await intentar(async () => (indice = await almacen.sumarVaso(fecha)))) || indice === null) return null;
          return { mensaje: "Un vaso más.", deshacer: () => almacen.marcarVaso(fecha, indice, false) };
        }),
    };
  },

  suplementos(almacen, { fecha, suplementos }) {
    if (!suplementos.length) return { texto: "Hoy no toca ninguno" };
    return {
      texto: `${contarMarcadas(suplementos)} de ${suplementos.length}`,
      visual: crearPuntos(suplementos.map(({ hora }) => Boolean(hora))),
      etiqueta: "Marcar cuál suplemento has tomado",
      accion: () => abrirRutinas(almacen, fecha, "Suplementos de hoy", suplementos, (hora) => `✓ Marcado a las ${hora}`),
    };
  },

  skincare(almacen, { fecha, skincare }) {
    if (!skincare.length) return { texto: "Hoy no toca" };
    const momento = new Date().getHours() < HORA_RUTINA_NOCHE ? "manana" : "noche";
    const suyos = skincare.filter((paso) => paso.momento === momento);
    const pasos = suyos.length ? suyos : skincare;
    const nombre = pasos[0].momento === "manana" ? "Mañana" : "Noche";
    return {
      texto: `${nombre}, ${contarMarcadas(pasos)} de ${pasos.length}`,
      visual: crearPuntos(pasos.map(({ hora }) => Boolean(hora))),
      etiqueta: `Marcar pasos de skincare: ${nombre.toLowerCase()}`,
      accion: () => abrirRutinas(almacen, fecha, `Skincare: ${nombre.toLowerCase()}`, pasos, () => "✓ Hecho"),
    };
  },

  energia(almacen, { fecha, energia }) {
    const niveles = NIVELES_ENERGIA.map((_, indice) =>
      crear("span", { class: energia === indice + 1 ? "punto punto--elegido" : "punto" }, String(indice + 1)),
    );
    return {
      texto: energia ? `${energia} de 5, ${NIVELES_ENERGIA[energia - 1].toLowerCase()}` : "Sin marcar",
      visual: crear("span", { class: "puntos", "aria-hidden": "true" }, ...niveles),
      etiqueta: "Marcar tu energía",
      accion: () => abrirEnergia(almacen, fecha, energia),
    };
  },

  libros(almacen, { apuntes: { libros } }) {
    if (!libros.length) return { texto: "Ningún libro empezado", enlace: "Elegir" };
    const paginas = sumar(libros, "paginas");
    const leidas = sumar(libros, "leidas");
    return {
      texto: paginas ? `${leidas} de ${paginas} páginas` : `${leidas} ${leidas === 1 ? "página" : "páginas"} hoy`,
      visual: crearMedidor(leidas, paginas),
      etiqueta: "Apuntar páginas leídas",
      accion: () => abrirApunte(almacen, "libros", libros),
    };
  },

  deporte(almacen, { apuntes: { deporte } }) {
    const deHoy = deporte.filter(({ hechos, previstos }) => hechos || previstos);
    const hechos = sumar(deHoy, "hechos");
    const previstos = sumar(deHoy, "previstos");
    return {
      texto: previstos
        ? `${formatearDuracion(hechos)} de ${formatearDuracion(previstos)}`
        : hechos
          ? `${formatearDuracion(hechos)} hechos`
          : "Hoy no toca",
      visual: deHoy.length ? crearMedidor(hechos, previstos || hechos) : "",
      etiqueta: "Apuntar minutos de deporte",
      // Lo que toca hoy va primero, para apuntarlo sin buscar.
      accion: () => abrirApunte(almacen, "deporte", [...deHoy, ...deporte.filter((una) => !deHoy.includes(una))]),
    };
  },

  proyectos(almacen, { apuntes: { proyectos } }) {
    if (!proyectos.length) return { texto: "Ninguno en marcha", enlace: "Elegir" };
    const [{ titulo, hechosTotal, minutosTotal }] = proyectos;
    const horas = minutosTotal ? `${formatearDuracion(hechosTotal)} de ${formatearDuracion(minutosTotal)}` : `${formatearDuracion(hechosTotal)} hechas`;
    return {
      texto: `${titulo}: ${horas}`,
      visual: minutosTotal ? crearMedidor(hechosTotal, minutosTotal) : "",
      etiqueta: "Apuntar tiempo en un proyecto",
      accion: () => abrirApunte(almacen, "proyectos", proyectos),
    };
  },

  renovaciones(almacen, { fecha, renovaciones }) {
    const [proxima] = renovaciones;
    return {
      texto: proxima ? proxima.nombre : "Nada pendiente",
      visual: proxima ? crearInsignia(proxima, fecha) : "",
      etiqueta: "Añadir una renovación",
      accion: () => crearRenovacion(almacen),
    };
  },
};
