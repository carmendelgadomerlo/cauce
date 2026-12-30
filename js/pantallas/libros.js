// Libros: la estantería, con los libros de lomo, y la lista completa.
import { crear, crearBoton } from "../dom.js";
import { ESTADOS_LIBRO } from "../modulos/colecciones.js";
import { crearApagado, crearTituloSeccion, crearVolver, montarPantalla } from "./comunes.js";
import { abrirEditor, abrirVentana } from "./editor.js";
import { crearCampoFoto, guardarConFoto, TAMANO_PORTADA } from "./fotos.js";
import { colorDe, crearLectura, crearPortada, numeroDe } from "./lectura.js";
import { intentar, mostrarMensaje } from "./mensajes.js";
import { crearLista } from "./modulo.js";

export function mostrarLibros(contenedor, almacen) {
  const vista = {}; // Qué libro se ve en «Hoy», si hay varios empezados.
  return montarPantalla(contenedor, {
    titulo: "Libros",
    lineas: [crearVolver("#/inicio", "Inicio")],
    clase: "pila",
    cargando: "Cargando tus libros…",
    error: "No he podido cargar tus libros",
    pedir: async () => ({ activo: (await almacen.cargarMenu()).has("libros"), libros: await almacen.listar("libros"), dia: await almacen.cargarDia() }),
    pintar: ({ activo, libros, dia }, pantalla) => [
      activo ? "" : crearApagado(),
      dia.apuntes.libros.length ? crear("section", { class: "tarjeta" }, crear("h2", {}, "Leyendo"), crearLectura(almacen, dia.apuntes.libros, vista, pantalla.recargar)) : "",
      ...(libros.length ? crearBaldas(almacen, libros, pantalla.recargar) : []),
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
      lomo.style.setProperty("--color-lomo", colorDe(libro.id));
      lomo.style.setProperty("--alto-lomo", `${10.25 + ((numero >>> 4) % 5) * 0.5}rem`);
      lomo.style.setProperty("--ancho-lomo", `${2.75 + ((numero >>> 8) % 4) * 0.25}rem`);
      if (leyendo) lomo.append(crear("span", { class: "lomo__marcapaginas", "aria-hidden": "true" }));
      return crear("li", {}, lomo);
    }),
  );
}

/** Ficha del libro: sus datos, cambiar su estado y editar. */
async function abrirLibro(almacen, libro, recargar) {
  const { id, titulo, autor, estado, paginaActual, paginasTotales, paginas } = libro;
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
  ].filter(([, valor]) => valor);

  const accion = await abrirVentana(titulo, (cerrar) =>
    crear(
      "div",
      { class: "pila" },
      crearPortada(almacen, libro),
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
        crearBoton(libro.foto ? "Cambiar la portada" : "Poner una portada", () => cerrar("portada"), "boton boton--secundario"),
        crearBoton("Cerrar", () => cerrar(), "boton boton--secundario"),
      ),
    ),
  );
  if (accion === "portada" && (await abrirPortada(almacen, libro))) recargar(foco);
  if (accion === "editar" && (await abrirEditor(almacen, "libros", libro))) recargar(foco);
}

/** Poner una foto de portada o volver a la dibujada. Devuelve si ha cambiado. */
function abrirPortada(almacen, { id, foto }) {
  return abrirVentana("Portada del libro", (cerrar) => {
    const campo = crearCampoFoto("Foto de la portada", TAMANO_PORTADA);
    const guardar = async (nueva) => {
      if (await guardarConFoto(() => almacen.ponerPortada(id, nueva))) cerrar(true);
    };
    const formulario = crear(
      "form",
      { class: "pila" },
      campo.nodo,
      crear(
        "div",
        { class: "botones" },
        crear("button", { class: "boton", type: "submit" }, "Guardar"),
        crearBoton("Cancelar", () => cerrar(), "boton boton--secundario"),
        foto ? crearBoton("Volver a la dibujada", () => guardar(null), "boton boton--secundario") : "",
      ),
    );
    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const nueva = await campo.leer();
      if (nueva) await guardar(nueva);
    });
    return formulario;
  });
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
