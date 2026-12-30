// Lista de la compra: productos habituales y cuánto queda de cada uno.
import { crear, crearBoton } from "../dom.js";
import { ESTADOS_COMPRA } from "../modulos/colecciones.js";
import { crearApagado, crearVolver, montarPantalla } from "./comunes.js";
import { intentar, mostrarError, mostrarMensaje } from "./mensajes.js";
import { crearLista } from "./modulo.js";

const FOCO_ANADIR = ["anadir-compra"];

const porComprar = (productos) => productos.filter(({ estado }) => estado !== "hay");

export function mostrarCompra(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Lista de la compra",
    lineas: [crearVolver("#/inicio", "Inicio")],
    clase: "columnas",
    cargando: "Cargando tu lista…",
    error: "No he podido cargar tu lista",
    pedir: async () => ({ activo: (await almacen.cargarMenu()).has("compra"), productos: await almacen.listar("compra") }),
    pintar: ({ activo, productos }, pantalla) => [
      activo ? "" : crearApagado(),
      crear("section", { class: "tarjeta" }, crear("h2", {}, "Por comprar"), ...crearTarjetaCompra(almacen, productos, pantalla.recargar)),
      ...crearLista(almacen, "compra", productos, pantalla, (producto) => crearEstado(almacen, producto, pantalla.recargar)),
    ],
  });
}

/** Lo que falta, con su tick, y el campo para añadir. Es igual en Inicio y en su apartado. */
export function crearTarjetaCompra(almacen, productos, recargar) {
  const faltan = porComprar(productos);
  return [
    faltan.length
      ? crear("ul", { class: "lista" }, ...faltan.map((producto) => crearPorComprar(almacen, producto, recargar)))
      : crear("p", { class: "texto-suave" }, productos.length ? "No falta nada." : "Apunta lo que falte. Al comprarlo, se queda guardado para la próxima vez."),
    crearAnadir(almacen, recargar),
  ];
}

function crearPorComprar(almacen, { id, nombre, estado }, recargar) {
  const casilla = crear("input", { class: "tarea__casilla", type: "checkbox", "data-foco": `comprar-${id}` });
  casilla.addEventListener("change", async () => {
    const volver = () => {
      casilla.checked = false;
    };
    if (!(await intentar(() => almacen.ponerCompra(id, "hay"), volver))) return;
    recargar(FOCO_ANADIR);
    mostrarMensaje(`«${nombre}», comprado.`, async () => {
      await almacen.ponerCompra(id, estado);
      recargar([`comprar-${id}`]);
    });
  });
  return crear(
    "li",
    {},
    crear("label", { class: "tarea" }, casilla, crear("span", { class: "tarea__texto" }, `${nombre} `, estado === "acaba" ? crear("span", { class: "tarea__detalle" }, "Se acaba") : "")),
  );
}

function crearAnadir(almacen, recargar) {
  const entrada = crear("input", { class: "campo", type: "text", maxlength: 80, autocomplete: "off", required: "", placeholder: "Pan, café…", "aria-label": "Añadir a la lista de la compra", "data-foco": FOCO_ANADIR[0] });
  const formulario = crear("form", { class: "en-linea" }, entrada, crear("button", { class: "boton boton--secundario", type: "submit" }, "Añadir"));
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const nombre = entrada.value.trim();
    if (!nombre) return;
    let deshacer;
    try {
      deshacer = await almacen.anadirCompra(nombre);
    } catch {
      mostrarError("No he podido añadirlo. Vuelve a intentarlo.");
      return;
    }
    recargar(FOCO_ANADIR);
    mostrarMensaje(`«${nombre}», en la lista.`, async () => {
      await deshacer();
      recargar(FOCO_ANADIR);
    });
  });
  return formulario;
}

/** Los tres estados, para cambiarlos con un toque. */
function crearEstado(almacen, { id, nombre, estado }, recargar) {
  return crear(
    "div",
    { class: "botones", role: "group", "aria-label": `Cuánto queda de «${nombre}»` },
    ...ESTADOS_COMPRA.map((uno) => {
      const boton = crearBoton(
        uno.nombre,
        async () => {
          if (await intentar(() => almacen.ponerCompra(id, uno.id))) recargar([`estado-${id}-${uno.id}`]);
        },
        "opcion",
      );
      boton.setAttribute("aria-pressed", String(uno.id === estado));
      boton.dataset.foco = `estado-${id}-${uno.id}`;
      return boton;
    }),
  );
}
