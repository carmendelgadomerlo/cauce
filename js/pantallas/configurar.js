import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { buscarModulo } from "../modulos/catalogo.js";
import { COLECCIONES } from "../modulos/colecciones.js";
import { mostrarConfigurarAgua } from "./agua.js";
import { crearVacio, crearVolver, formatearFecha, montarPantalla } from "./comunes.js";
import { abrirEditor, borrarElemento } from "./editor.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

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
  const { singular, femenino, nota, grupos, titulo, detalle } = COLECCIONES[coleccion];

  const editar = async (elemento) => {
    if (await abrirEditor(almacen, coleccion, elemento)) recargar();
  };
  const borrar = async (elemento) => {
    if (await borrarElemento(almacen, coleccion, elemento)) recargar();
  };
  /** El elemento de al lado: el anterior (-1) o el siguiente (1) de su mismo grupo. */
  const buscarVecino = (elemento, paso) => {
    const grupo = grupos ? elementos.filter((uno) => uno[grupos.campo] === elemento[grupos.campo]) : elementos;
    return grupo[grupo.indexOf(elemento) + paso];
  };
  const mover = async (elemento, paso) => {
    const { id } = elemento;
    // El foco sigue en la misma flecha o, si ya no se puede usar, en la contraria.
    const foco = paso < 0 ? [`subir-${id}`, `bajar-${id}`] : [`bajar-${id}`, `subir-${id}`];
    const vecino = buscarVecino(elemento, paso);
    if (await intentar(() => almacen.intercambiar(coleccion, id, vecino.id))) recargar(foco);
  };

  const crearFlecha = (elemento, paso) => {
    const icono = paso < 0 ? "subir" : "bajar";
    const boton = crearBotonIcono(icono, `${paso < 0 ? "Subir" : "Bajar"} «${titulo(elemento)}»`, () => mover(elemento, paso));
    boton.dataset.foco = `${icono}-${elemento.id}`;
    boton.disabled = !buscarVecino(elemento, paso);
    return boton;
  };

  /** Un proyecto se puede convertir en objetivo, para que la app reparta sus horas. */
  const convertir = async (proyecto) => {
    const resultado = await abrirEditor(
      almacen,
      "objetivos",
      { titulo: proyecto.nombre, minutos: proyecto.minutos },
      { titulo: "Convertir en objetivo", guardar: (objetivo) => almacen.convertirProyecto(proyecto.id, objetivo) },
    );
    if (!resultado) return;
    window.dispatchEvent(new Event("cauce:modulos")); // Puede haberse activado Visión.
    mostrarMensaje(`«${proyecto.nombre}» ya es un objetivo. Lo verás en Visión.`);
    recargar([`plan-${proyecto.id}`]);
  };
  const crearPlan = (proyecto) => {
    if (proyecto.objetivoId) {
      const atributos = { class: "enlace-suelto", href: `#/vision/${proyecto.objetivoId}`, "aria-label": `Ver el plan de «${proyecto.nombre}»` };
      const enlace = crear("a", atributos, "Ver su plan");
      enlace.dataset.foco = `plan-${proyecto.id}`;
      return enlace;
    }
    if (proyecto.estado === "terminado") return "";
    const boton = crearBoton("Convertir en objetivo", () => convertir(proyecto), "boton boton--secundario");
    boton.setAttribute("aria-label", `Convertir en objetivo «${proyecto.nombre}»`);
    return boton;
  };

  const crearElemento = (elemento) =>
    crear(
      "li",
      { class: "elemento" },
      crear(
        "div",
        { class: "elemento__texto" },
        crear("p", {}, titulo(elemento)),
        crear("p", { class: "texto-suave" }, detalle(elemento, formatearFecha)),
        coleccion === "proyectos" ? crearPlan(elemento) : "",
      ),
      crear(
        "div",
        { class: "elemento__acciones" },
        crearFlecha(elemento, -1),
        crearFlecha(elemento, 1),
        crearBotonIcono("editar", `Editar «${titulo(elemento)}»`, () => editar(elemento)),
        crearBotonIcono("borrar", `Borrar «${titulo(elemento)}»`, () => borrar(elemento)),
      ),
    );
  const crearUl = (lista) => crear("ul", { class: "lista" }, ...lista.map(crearElemento));
  const crearGrupo = ({ id, nombre }) => {
    const lista = elementos.filter((elemento) => elemento[grupos.campo] === id);
    return lista.length ? [crear("h2", {}, nombre), crearUl(lista)] : [];
  };

  return [
    crear(
      "section",
      { class: "tarjeta" },
      nota ? crear("p", { class: "texto-suave" }, nota) : "",
      ...(elementos.length === 0
        ? [crear("p", {}, `Todavía no hay ${femenino ? "ninguna" : "ningún"} ${singular}.`)]
        : grupos
          ? grupos.opciones.flatMap(crearGrupo)
          : [crearUl(elementos)]),
      crearBoton(`Añadir ${singular}`, () => editar()),
    ),
  ];
}
