// El libro que se está leyendo: portada, página y contador de hoy. Lo usan Inicio y Libros.
import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { abrirVentana, confirmar, crearControl } from "./editor.js";
import { crearFoto, textoFalta } from "./fotos.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

// Tonos apagados sobre los que el título, casi blanco, se lee bien.
const COLORES = ["#6b557d", "#4f6350", "#8a4b3c", "#3b3147", "#4a6a86", "#7a5d28"];

/** Número que sale siempre igual para el mismo libro. */
export function numeroDe(id) {
  let numero = 7;
  for (const letra of id) numero = (numero * 31 + letra.codePointAt(0)) >>> 0;
  return numero;
}
export const colorDe = (id) => COLORES[numeroDe(id) % COLORES.length];

/** Foto propia o, si no hay, una portada dibujada con el color de su lomo. */
export function crearPortada(almacen, { id, titulo, autor, foto }) {
  const dibujar = (falta = false) => {
    // Adorno: el título y el autor están escritos al lado.
    const portada = crear("div", { class: "portada-libro", "aria-hidden": "true" }, crear("span", { class: "portada-libro__titulo" }, titulo), crear("span", { class: "portada-libro__autor" }, falta && almacen.enCuenta ? textoFalta(almacen) : autor));
    portada.style.setProperty("--color-lomo", colorDe(id));
    return portada;
  };
  return foto ? crearFoto(almacen, foto, "", "portada-libro portada-libro--foto", () => dibujar(true)) : dibujar();
}

const textoPagina = ({ paginaActual, paginasTotales }) => `Página ${paginaActual}${paginasTotales ? ` de ${paginasTotales}` : ""}`;

/** Al llegar al final, pregunta si está terminado. No lo da por leído sola. */
export async function preguntarSiTerminado(almacen, id, recargar) {
  const libro = (await almacen.listar("libros").catch(() => [])).find((uno) => uno.id === id);
  if (!libro || libro.estado !== "leyendo") return;
  if (!(await confirmar(`¿Has terminado «${libro.titulo}»?`, "Has llegado a la última página.", "Sí, terminado"))) return;
  if (!(await intentar(() => almacen.guardar("libros", { ...libro, estado: "leido" })))) return;
  recargar(["abrir-libros"]);
  mostrarMensaje(`«${libro.titulo}», leído.`, async () => {
    await almacen.guardar("libros", libro);
    recargar();
  });
}

/** `vista.libro` recuerda cuál se está viendo si hay varios empezados. */
export function crearLectura(almacen, libros, vista, recargar) {
  const sitio = Math.max(0, libros.findIndex(({ id }) => id === vista.libro));
  const libro = libros[sitio];
  const { id, titulo, autor, paginas, paginaActual, paginasTotales, leidas } = libro;

  /** `accion` devuelve { deshacer, acabado, resultado }. */
  const cambiar = async (accion, foco, crearMensaje) => {
    let cambio;
    if (!(await intentar(async () => (cambio = await accion())))) return;
    await recargar(foco);
    if (crearMensaje) {
      mostrarMensaje(crearMensaje(cambio.resultado), async () => {
        await cambio.deshacer();
        recargar(foco);
      });
    }
    if (cambio.acabado) preguntarSiTerminado(almacen, id, recargar);
  };
  const crearPaso = (paso) => {
    const icono = paso > 0 ? "sumar" : "restar";
    const foco = paso > 0 ? ["sumar-pagina", "restar-pagina"] : ["restar-pagina", "sumar-pagina"];
    const boton = crearBotonIcono(icono, paso > 0 ? "Una página más" : "Una página menos", () => {
      boton.disabled = true;
      return cambiar(() => almacen.apuntarPaginas(id, leidas + paso), foco);
    });
    boton.classList.add("redondo", ...(paso < 0 ? ["redondo--suave"] : []));
    boton.dataset.foco = foco[0];
    boton.disabled = paso > 0 ? paginasTotales > 0 && paginaActual >= paginasTotales : leidas === 0;
    return boton;
  };
  const irA = crearBoton(
    "Voy por la página…",
    async () => {
      const pagina = await pedirPagina(libro);
      if (pagina === null) return;
      await cambiar(() => almacen.irAPagina(id, pagina), ["ir-a-pagina"], (cuentan) => `Vas por la página ${pagina}.${cuentan ? ` Hoy, ${cuentan} ${cuentan === 1 ? "página" : "páginas"}.` : ""}`);
    },
    "boton-texto",
  );
  irA.dataset.foco = "ir-a-pagina";

  return crear(
    "div",
    { class: "lectura" },
    crearPortada(almacen, libro),
    crear(
      "div",
      { class: "lectura__texto" },
      crear("p", { class: "lectura__titulo" }, titulo),
      autor ? crear("p", { class: "texto-suave" }, autor) : "",
      crear("p", {}, textoPagina(libro)),
      crear(
        "div",
        { class: "contador", role: "group", "aria-label": "Páginas de hoy" },
        crearPaso(-1),
        crear("p", { "aria-live": "polite" }, paginas ? `Hoy: ${leidas} de ${paginas}` : `Hoy: ${leidas}`),
        crearPaso(1),
      ),
      irA,
    ),
    libros.length > 1 ? crearCambio(libros, sitio, vista, recargar) : "",
  );
}

function crearCambio(libros, sitio, vista, recargar) {
  const crearFlecha = (icono, etiqueta, paso) => {
    const boton = crearBotonIcono(icono, etiqueta, () => {
      vista.libro = libros[(sitio + paso + libros.length) % libros.length].id;
      recargar([`libro-${icono}`]);
    });
    boton.dataset.foco = `libro-${icono}`;
    return boton;
  };
  return crear(
    "div",
    { class: "lectura__cambio" },
    crearFlecha("anterior", "Libro anterior", -1),
    crear("p", { class: "texto-suave" }, `Libro ${sitio + 1} de ${libros.length}`),
    crearFlecha("siguiente", "Libro siguiente", 1),
  );
}

/** Devuelve la página, o null si se cancela. */
function pedirPagina({ titulo, paginaActual, paginasTotales }) {
  return abrirVentana("¿Por qué página vas?", (cerrar) => {
    const control = crearControl({ id: "pagina", etiqueta: titulo, tipo: "entero", maximo: paginasTotales || 20_000, obligatorio: true }, paginaActual);
    const formulario = crear(
      "form",
      { class: "pila" },
      control.nodo,
      crear("p", { class: "texto-suave" }, "Lo que avances cuenta como leído hoy, salvo que sean más de 100 páginas de golpe."),
      crear("div", { class: "botones" }, crear("button", { class: "boton", type: "submit" }, "Guardar"), crearBoton("Cancelar", () => cerrar(), "boton boton--secundario")),
    );
    formulario.addEventListener("submit", (evento) => {
      evento.preventDefault();
      cerrar(control.leer());
    });
    return formulario;
  });
}
