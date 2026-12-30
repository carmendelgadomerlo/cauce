import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { buscarModulo, rutaDe } from "../modulos/catalogo.js";
import { COLECCIONES } from "../modulos/colecciones.js";
import { crearAgua, crearConfigurarAgua } from "./agua.js";
import { crearApagado, crearFila, crearVacio, crearVolver, formatearFecha, montarPantalla } from "./comunes.js";
import { crearTusDias } from "./dias.js";
import { abrirEditor, borrarElemento } from "./editor.js";
import { crearEnergia } from "./energia.js";
import { intentar, mostrarMensaje } from "./mensajes.js";
import { abrirApunte } from "./paneles.js";
import { crearPasosHechos } from "./proyectos.js";
import { crearSkincare, crearSuplementos } from "./rutinas.js";
import { crearElegirFigura } from "./tarjetas.js";

/** Apartado de un módulo: lo de hoy y, debajo, su configuración. */
export function mostrarModulo(contenedor, almacen, id) {
  const encontrado = buscarModulo(id);
  const modulo = encontrado?.disponible ? encontrado : null;
  return montarPantalla(contenedor, {
    titulo: modulo?.nombre ?? "Módulo",
    lineas: [crearVolver("#/inicio", "Inicio")],
    clase: "pila",
    cargando: "Cargando…",
    error: "No he podido cargar este apartado",
    pedir: async () =>
      modulo && {
        dia: await almacen.cargarDia(),
        agua: id === "agua" ? await almacen.cargarAgua() : null,
        elementos: modulo.coleccion ? await almacen.listar(modulo.coleccion) : null,
      },
    pintar: (datos, pantalla) =>
      datos
        ? crearApartado(almacen, modulo, datos, pantalla)
        : [crearVacio("No encuentro este módulo", "Vuelve a Mis módulos para elegir otro.")],
  });
}

function crearApartado(almacen, modulo, { dia, agua, elementos }, pantalla) {
  const { id, ruta } = modulo;
  const partes = [];
  if (!dia.modulos.has(id)) {
    partes.push(crearApagado());
  } else {
    partes.push(...(HOY[id]?.(almacen, dia, pantalla.recargar) ?? []));
  }
  if (agua) partes.push(crearConfigurarAgua(almacen, agua.objetivo, pantalla.recargar));
  if (elementos) partes.push(...crearLista(almacen, modulo.coleccion, elementos, pantalla));
  if (ruta) partes.push(crear("a", { class: "enlace-suelto", href: rutaDe(modulo) }, `Ir a ${modulo.nombre}`));
  if (partes.length === 0) partes.push(crearVacio("Aquí no hay nada que configurar", "Este módulo funciona solo."));
  return partes;
}

// Lo de hoy de cada módulo, si tiene algo que enseñar.
const HOY = {
  agua: (almacen, dia) => (dia.vasos ? [crearAgua(almacen, dia)] : []),
  suplementos: (almacen, dia, recargar) => (dia.suplementos.length ? [crearSuplementos(almacen, dia, recargar)] : []),
  skincare: (almacen, dia, recargar) => (dia.skincare.length ? [crearSkincare(almacen, dia, recargar)] : []),
  dias: (almacen, dia, recargar) => [crearTusDias(almacen, dia, recargar)],
  energia: (almacen, dia, recargar) => [crearEnergia(almacen, dia, recargar)],
  deporte: (almacen, { apuntes: { deporte }, figura }, recargar) => [
    ...crearApuntes(almacen, "deporte", "Apuntar minutos", deporte, recargar, ({ titulo, hechos, previstos }) => ({ titulo, hechos, minutos: previstos, detalle: "Hoy" })),
    crear("section", { class: "tarjeta" }, crear("h2", {}, "Dibujo en Inicio"), crearElegirFigura(almacen, figura, (id) => recargar([`figura-${id}`]))),
  ],
  proyectos: (almacen, { apuntes: { proyectos } }, recargar) =>
    crearApuntes(almacen, "proyectos", "Apuntar tiempo", proyectos, recargar, ({ titulo, hechosTotal, minutosTotal }) => ({ titulo, hechos: hechosTotal, minutos: minutosTotal })),
};

/** Progreso de deporte o de los proyectos en marcha, con su acción rápida. */
function crearApuntes(almacen, modulo, etiqueta, elementos, recargar, aFila) {
  const visibles = elementos.filter(({ hechos, previstos }) => modulo !== "deporte" || hechos || previstos);
  if (!elementos.length) return [];
  const boton = crearBoton(etiqueta, async () => {
    const cambio = await abrirApunte(almacen, modulo, [...visibles, ...elementos.filter((uno) => !visibles.includes(uno))]);
    if (!cambio) return;
    recargar(["apuntar"]);
    mostrarMensaje(cambio.mensaje, async () => {
      await cambio.deshacer();
      recargar(["apuntar"]);
    });
  });
  boton.dataset.foco = "apuntar";
  return [
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, modulo === "deporte" ? "Hoy" : "En marcha"),
      visibles.length ? crear("ul", { class: "lista" }, ...visibles.map((uno) => crearFila(aFila(uno)))) : crear("p", {}, "Hoy no toca, pero puedes apuntar lo que hagas."),
      boton,
    ),
  ];
}

const TITULOS = { tareas: "Tareas", objetivos: "Objetivos", libros: "Todos los libros", compra: "Tus productos" };

// Lo que se añade bajo el texto de cada elemento.
const EXTRAS = { proyectos: (proyecto) => crearPasosHechos(proyecto, formatearFecha) };

/** Lista de un módulo, para añadir, editar, ordenar y borrar. `crearExtra` recibe cada elemento. */
export function crearLista(almacen, coleccion, elementos, { recargar }, crearExtra = EXTRAS[coleccion] ?? (() => "")) {
  const { singular, femenino, nota, grupos, titulo, detalle } = COLECCIONES[coleccion];

  const editar = async (elemento) => {
    if (await abrirEditor(almacen, coleccion, elemento)) recargar();
  };
  const borrar = async (elemento) => {
    if (await borrarElemento(almacen, coleccion, elemento)) recargar();
  };
  const duplicar = async ({ id, ...copia }) => {
    if (await abrirEditor(almacen, coleccion, copia, { titulo: `Duplicar «${titulo(copia)}»` })) recargar([`duplicar-${id}`]);
  };
  /** Los elementos de un grupo. Uno puede estar en todos, como un paso de mañana y noche. */
  const delGrupo = (id) => elementos.filter((uno) => [id, grupos.enTodos].includes(uno[grupos.campo]));
  /** El elemento de al lado en su lista: el anterior (-1) o el siguiente (1). */
  const buscarVecino = (lista, elemento, paso) => {
    return lista[lista.indexOf(elemento) + paso];
  };
  const crearFlecha = (lista, elemento, paso, grupo) => {
    const vecino = buscarVecino(lista, elemento, paso);
    // El foco sigue en la misma flecha o, si ya no se puede usar, en la contraria.
    const [icono, contrario] = paso < 0 ? ["subir", "bajar"] : ["bajar", "subir"];
    const foco = [icono, contrario].map((uno) => `${uno}-${grupo}${elemento.id}`);
    const boton = crearBotonIcono(icono, `${paso < 0 ? "Subir" : "Bajar"} «${titulo(elemento)}»`, async () => {
      if (await intentar(() => almacen.intercambiar(coleccion, elemento.id, vecino.id))) recargar(foco);
    });
    boton.dataset.foco = foco[0];
    boton.disabled = !vecino;
    return boton;
  };
  const crearDuplicar = (elemento) => {
    const boton = crearBotonIcono("duplicar", `Duplicar «${titulo(elemento)}»`, () => duplicar(elemento));
    boton.dataset.foco = `duplicar-${elemento.id}`;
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

  const crearElemento = (elemento, lista, grupo) =>
    crear(
      "li",
      { class: "elemento" },
      crear(
        "div",
        { class: "elemento__texto" },
        crear("p", {}, titulo(elemento)),
        crear("p", { class: "texto-suave" }, detalle(elemento, formatearFecha)),
        coleccion === "proyectos" ? crearPlan(elemento) : "",
        crearExtra(elemento),
      ),
      crear(
        "div",
        { class: "elemento__acciones" },
        crearFlecha(lista, elemento, -1, grupo),
        crearFlecha(lista, elemento, 1, grupo),
        coleccion === "skincare" ? crearDuplicar(elemento) : "",
        crearBotonIcono("editar", `Editar «${titulo(elemento)}»`, () => editar(elemento)),
        crearBotonIcono("borrar", `Borrar «${titulo(elemento)}»`, () => borrar(elemento)),
      ),
    );
  const crearUl = (lista, grupo = "") => crear("ul", { class: "lista" }, ...lista.map((elemento) => crearElemento(elemento, lista, grupo)));
  const crearGrupo = ({ id, nombre }) => {
    const lista = delGrupo(id);
    return lista.length ? [crear("h3", {}, nombre), crearUl(lista, `${id}-`)] : [];
  };

  return [
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, TITULOS[coleccion] ?? "Configuración"),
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
