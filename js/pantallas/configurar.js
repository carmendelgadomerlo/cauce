import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { buscarModulo } from "../modulos/catalogo.js";
import { COLECCIONES } from "../modulos/colecciones.js";
import { mostrarConfigurarAgua } from "./agua.js";
import { crearVacio, crearVolver, formatearFecha, montarPantalla } from "./comunes.js";
import { abrirEditor, borrarElemento } from "./editor.js";
import { intentar } from "./mensajes.js";

/** Pantalla «Configurar» de un módulo: su lista, para añadir, editar, ordenar y borrar. */
export function mostrarConfigurar(contenedor, almacen, idModulo) {
  if (idModulo === "agua") return mostrarConfigurarAgua(contenedor, almacen);
  const modulo = buscarModulo(idModulo);
  const coleccion = modulo?.disponible ? modulo.coleccion : undefined;
  return montarPantalla(contenedor, {
    titulo: coleccion ? `Configurar ${modulo.nombre.toLowerCase()}` : "Configurar",
    lineas: [crearVolver("#/modulos", "Mis módulos")],
    clase: "pila",
    cargando: "Cargando la lista…",
    error: "No he podido cargar la lista",
    pedir: async () => (coleccion ? almacen.listar(coleccion) : null),
    pintar: (elementos, pantalla) =>
      elementos
        ? crearLista(almacen, coleccion, elementos, pantalla)
        : [crearVacio("Este módulo no se configura", "Vuelve a Mis módulos para elegir otro.")],
  });
}

function crearLista(almacen, coleccion, elementos, { recargar }) {
  const { singular, femenino, nota, titulo, detalle } = COLECCIONES[coleccion];

  const editar = async (elemento) => {
    if (await abrirEditor(almacen, coleccion, elemento)) recargar();
  };
  const borrar = async (elemento) => {
    if (await borrarElemento(almacen, coleccion, elemento)) recargar();
  };
  const mover = async (indice, paso) => {
    const { id } = elementos[indice];
    // El foco sigue en la misma flecha o, si ya no se puede usar, en la contraria.
    const foco = paso < 0 ? [`subir-${id}`, `bajar-${id}`] : [`bajar-${id}`, `subir-${id}`];
    const vecino = elementos[indice + paso];
    if (await intentar(() => almacen.intercambiar(coleccion, id, vecino.id))) recargar(foco);
  };

  const crearFlecha = (elemento, indice, paso) => {
    const icono = paso < 0 ? "subir" : "bajar";
    const boton = crearBotonIcono(icono, `${paso < 0 ? "Subir" : "Bajar"} «${titulo(elemento)}»`, () => mover(indice, paso));
    boton.dataset.foco = `${icono}-${elemento.id}`;
    boton.disabled = !elementos[indice + paso];
    return boton;
  };

  const filas = elementos.map((elemento, indice) =>
    crear(
      "li",
      { class: "elemento" },
      crear(
        "div",
        { class: "elemento__texto" },
        crear("p", {}, titulo(elemento)),
        crear("p", { class: "texto-suave" }, detalle(elemento, formatearFecha)),
      ),
      crear(
        "div",
        { class: "elemento__acciones" },
        crearFlecha(elemento, indice, -1),
        crearFlecha(elemento, indice, 1),
        crearBotonIcono("editar", `Editar «${titulo(elemento)}»`, () => editar(elemento)),
        crearBotonIcono("borrar", `Borrar «${titulo(elemento)}»`, () => borrar(elemento)),
      ),
    ),
  );

  return [
    crear(
      "section",
      { class: "tarjeta" },
      nota ? crear("p", { class: "texto-suave" }, nota) : "",
      filas.length
        ? crear("ul", { class: "lista" }, ...filas)
        : crear("p", {}, `Todavía no hay ${femenino ? "ninguna" : "ningún"} ${singular}.`),
      crearBoton(`Añadir ${singular}`, () => editar()),
    ),
  ];
}
