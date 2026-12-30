// Libros: la estantería, con los libros de lomo, y la lista completa.
import { crear, crearBoton } from "../dom.js";
import { ESTADOS_LIBRO } from "../modulos/colecciones.js";
import { formatearDuracion } from "../plan/duracion.js";
import { crearApagado, crearTituloSeccion, crearVolver, montarPantalla } from "./comunes.js";
import { abrirEditor, abrirVentana } from "./editor.js";
import { intentar, mostrarMensaje } from "./mensajes.js";
import { crearLista } from "./modulo.js";
import { abrirApunte } from "./paneles.js";

// Tonos apagados sobre los que el título, casi blanco, se lee bien.
const COLORES = ["#6b557d", "#4f6350", "#8a4b3c", "#3b3147", "#4a6a86", "#7a5d28"];

/** Número que sale siempre igual para el mismo libro. */
function numeroDe(id) {
  let numero = 7;
  for (const letra of id) numero = (numero * 31 + letra.codePointAt(0)) >>> 0;
  return numero;
}

export function mostrarLibros(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Libros",
    lineas: [crearVolver("#/inicio", "Inicio")],
    clase: "pila",
    cargando: "Cargando tus libros…",
    error: "No he podido cargar tus libros",
    pedir: async () => ({ activo: (await almacen.cargarMenu()).has("libros"), libros: await almacen.listar("libros"), dia: await almacen.cargarDia() }),
    pintar: ({ activo, libros, dia }, pantalla) => [
      activo ? "" : crearApagado(),
      ...(libros.length ? crearBaldas(almacen, libros, pantalla.recargar) : []),
      ...crearHoy(almacen, dia.apuntes.libros, pantalla.recargar),
      ...crearLista(almacen, "libros", libros, pantalla),
    ],
  });
}

function crearBaldas(almacen, libros, recargar) {
  const leidos = libros.filter(({ estado }) => estado === "leido");
  const porLeer = ordenarBalda(libros);
  return [
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, "Leyendo y pendientes"),
      porLeer.length ? crearBalda(almacen, porLeer, "Leyendo y pendientes", recargar) : crear("p", {}, "No te queda ninguno pendiente."),
    ),
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, "Leídos"),
      leidos.length ? crearBalda(almacen, leidos, "Leídos", recargar) : crear("p", {}, "Cuando termines uno, pasará a esta balda."),
    ),
  ];
}

/** Los que se están leyendo, primero. Los leídos van en otra balda. */
const ordenarBalda = (libros) => [...libros.filter(({ estado }) => estado === "leyendo"), ...libros.filter(({ estado }) => estado === "pendiente")];

function crearHoy(almacen, leyendo, recargar) {
  if (!leyendo.length) return [];
  const boton = crearBoton("Apuntar páginas", async () => {
    const cambio = await abrirApunte(almacen, "libros", leyendo);
    if (cambio) avisar(cambio, recargar, ["apuntar"]);
  });
  boton.dataset.foco = "apuntar";
  return [
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, "Hoy"),
      crear(
        "ul",
        { class: "lista" },
        ...leyendo.map(({ titulo, leidas, paginas, paginaActual, paginasTotales }) =>
          crear(
            "li",
            { class: "fila" },
            crear("p", { class: "fila__nombre" }, titulo),
            crear("p", { class: "texto-suave" }, paginas ? `${leidas} de ${paginas} páginas hoy` : `${leidas} páginas hoy`),
            paginaActual ? crear("p", { class: "texto-suave" }, textoPagina({ paginaActual, paginasTotales })) : "",
          ),
        ),
      ),
      boton,
    ),
  ];
}

const textoPagina = ({ paginaActual, paginasTotales }) => `Página ${paginaActual}${paginasTotales ? ` de ${paginasTotales}` : ""}`;

function avisar({ mensaje, deshacer }, recargar, foco) {
  recargar(foco);
  mostrarMensaje(mensaje, async () => {
    await deshacer();
    recargar(foco);
  });
}

/** Libros de lomo. Si no caben, la balda se desplaza a los lados sin mover la página. */
function crearBalda(almacen, libros, nombre, recargar) {
  return crear(
    "ul",
    { class: "balda", "aria-label": nombre },
    ...libros.map((libro) => {
      const numero = numeroDe(libro.id);
      const leyendo = libro.estado === "leyendo";
      const lomo = crearBoton(crear("span", { class: "lomo__titulo" }, libro.titulo), () => abrirLibro(almacen, libro, recargar), "lomo");
      lomo.setAttribute("aria-label", [libro.titulo, libro.autor, leyendo ? "lo estás leyendo" : ""].filter(Boolean).join(", "));
      lomo.dataset.foco = `libro-${libro.id}`;
      lomo.style.setProperty("--color-lomo", COLORES[numero % COLORES.length]);
      lomo.style.setProperty("--alto-lomo", `${10.25 + ((numero >>> 4) % 5) * 0.5}rem`);
      lomo.style.setProperty("--ancho-lomo", `${2.75 + ((numero >>> 8) % 4) * 0.25}rem`);
      if (leyendo) lomo.append(crear("span", { class: "lomo__marcapaginas", "aria-hidden": "true" }));
      return crear("li", {}, lomo);
    }),
  );
}

/** Ficha del libro: sus datos, cambiar su estado y editar. */
async function abrirLibro(almacen, libro, recargar) {
  const { id, titulo, autor, estado, paginaActual, paginasTotales, paginas, minutos } = libro;
  const foco = [`libro-${id}`];
  const cambiar = async (nuevo, mensaje, cerrar) => {
    if (!(await intentar(() => almacen.guardar("libros", { ...libro, ...nuevo })))) return;
    cerrar();
    avisar({ mensaje, deshacer: () => almacen.guardar("libros", libro) }, recargar, foco);
  };
  const datos = [
    ["Autor o autora", autor],
    ["Estado", ESTADOS_LIBRO.find((uno) => uno.id === estado).nombre],
    ["Páginas totales", paginasTotales],
    ["Página actual", paginaActual],
    ["Páginas al día", paginas],
    ["Lectura al día", minutos && formatearDuracion(minutos)],
  ].filter(([, valor]) => valor);

  const accion = await abrirVentana(titulo, (cerrar) =>
    crear(
      "div",
      { class: "pila" },
      crear("dl", { class: "datos" }, ...datos.map(([nombre, valor]) => crear("div", {}, crear("dt", {}, nombre), crear("dd", {}, String(valor))))),
      crear(
        "div",
        { class: "botones" },
        estado === "leyendo"
          ? crearBoton("Marcar como leído", () =>
              cambiar({ estado: "leido", paginaActual: paginasTotales || paginaActual }, `«${titulo}», leído.`, cerrar),
            )
          : crearBoton(estado === "leido" ? "Volver a leer" : "Empezar a leer", () =>
              cambiar({ estado: "leyendo", ...(estado === "leido" ? { paginaActual: 0 } : {}) }, `Ya estás leyendo «${titulo}».`, cerrar),
            ),
        crearBoton("Editar", () => cerrar("editar"), "boton boton--secundario"),
        crearBoton("Cerrar", () => cerrar(), "boton boton--secundario"),
      ),
    ),
  );
  if (accion === "editar" && (await abrirEditor(almacen, "libros", libro))) recargar(foco);
}

/** Sección de Inicio: el que se está leyendo y los pendientes. */
export function crearTuEstanteria(almacen, { libros }, recargar) {
  const porLeer = ordenarBalda(libros);
  return crear(
    "section",
    { "aria-labelledby": "titulo-estanteria" },
    crearTituloSeccion("titulo-estanteria", "Tu estantería", { href: "#/libros", texto: "Libros" }),
    crear(
      "div",
      { class: "tarjeta" },
      porLeer.length
        ? crearBalda(almacen, porLeer, "Leyendo y pendientes", recargar)
        : crear("p", {}, libros.length ? "No te queda ninguno pendiente. Buen momento para elegir otro." : "Añade el primer libro y lo verás aquí, en su balda."),
    ),
  );
}
