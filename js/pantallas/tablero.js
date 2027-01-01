// «Mi tablero»: las metas de un año o de un semestre, con sus piezas para ordenar y cambiar.
import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { buscarLamina, LAMINAS, TEMAS_LAMINA } from "../modulos/laminas.js";
import { buscarDibujo, dibujosPara } from "../modulos/metas.js";
import { esDeLaApp, nombreTablero, PIEZAS_MAXIMAS, PLANTILLAS, TEXTO_MAXIMO } from "../plan/tablero.js";
import { crearTituloSeccion } from "./comunes.js";
import { abrirEditor, abrirVentana, confirmar, crearControl } from "./editor.js";
import { crearCampoFoto, crearFoto, guardarConFoto, TAMANO_PIEZA } from "./fotos.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

const SIN_NOMBRE = "Imagen de tu tablero";
const PIEZAS_EN_INICIO = 6;
const EJEMPLOS = ["meta-casa", "meta-viaje", "meta-huerto"];

const esSemestre = (clave) => clave.includes("-");

/** Qué es una pieza: "frase", "meta", "imagen" (propia) o "lamina" (de cuando se ponían sueltas). */
const claseDe = ({ tipo, foto }) => (tipo === "texto" ? "frase" : buscarDibujo(foto) ? "meta" : esDeLaApp(foto) ? "lamina" : "imagen");

// --- El tablero

/** Las piezas colocadas. Con `convertir`, las metas sin objetivo ofrecen crearlo. */
function crearComposicion(almacen, { plantilla, piezas }, convertir, clase = "") {
  return crear("ul", { class: `tablero tablero--${plantilla} ${clase}` }, ...piezas.map((pieza) => crearPieza(almacen, pieza, convertir)));
}

function crearPieza(almacen, pieza, convertir) {
  const { id, texto, foto, objetivoId, conseguida } = pieza;
  const clase = claseDe(pieza);
  const marca = conseguida ? crear("span", { class: "tablero__marca" }, "✓ Conseguida") : "";
  const sinFoto = () => crear("span", { class: "tablero__falta" }, "La imagen no está en este dispositivo");
  const contenido =
    clase === "frase"
      ? [foto ? crearFoto(almacen, foto, "", "tablero__fondo", () => "") : "", crear("span", { class: "tablero__frase" }, texto, marca)]
      : [
          // Con texto debajo, la imagen no necesita otro para los lectores de pantalla.
          crearFoto(almacen, foto, texto ? "" : SIN_NOMBRE, `tablero__foto tablero__foto--${clase}`, sinFoto),
          texto || marca ? crear("span", { class: "tablero__texto" }, texto, marca) : "",
        ];
  const atributos = { class: "tablero__contenido", "data-foco": `pieza-${id}` };
  let nodo;
  if (objetivoId) nodo = crear("a", { ...atributos, href: `#/vision/${objetivoId}`, "aria-label": `${texto || SIN_NOMBRE}${conseguida ? ", conseguida" : ""}: ver su plan` }, ...contenido);
  else if (convertir && texto && ["meta", "imagen"].includes(clase)) {
    nodo = crear("button", { ...atributos, type: "button" }, ...contenido);
    nodo.addEventListener("click", () => convertir(pieza));
  } else nodo = crear("div", { class: atributos.class }, ...contenido);
  return crear("li", { class: `tablero__pieza tablero__pieza--${clase}${foto ? " tablero__pieza--imagen" : ""}` }, nodo);
}

/** Lo que pasa al tocar una meta sin objetivo: ofrece crearlo, con el título ya puesto. */
const crearConvertir = (almacen, clave, recargar) => async (pieza) => {
  const quiere = await abrirVentana(pieza.texto, (cerrar) =>
    crear(
      "div",
      { class: "pila" },
      crear("p", {}, "Esta meta aún no tiene un plan. Si la conviertes en objetivo, le pones una fecha y, si quieres, horas."),
      crear("div", { class: "botones" }, crearBoton("Convertir en objetivo", () => cerrar(true)), crearBoton("Cerrar", () => cerrar(), "boton boton--secundario")),
    ),
  );
  if (!quiere) return;
  const guardado = await abrirEditor(almacen, "objetivos", { titulo: pieza.texto, periodo: esSemestre(clave) ? "semestral" : "anual" }, {
    titulo: "Convertir en objetivo",
    guardar: (valores) => almacen.convertirPieza(clave, pieza.id, valores),
  });
  if (guardado) recargar([`pieza-${pieza.id}`]);
};

/** Versión pequeña para Inicio. */
export function crearTuTablero(almacen, { tablero }, recargar) {
  const { clave, plantilla, piezas } = tablero;
  return crear(
    "section",
    { "aria-labelledby": "titulo-tablero" },
    crearTituloSeccion("titulo-tablero", "Tu tablero", { href: "#/vision/tablero", texto: "Abrir" }),
    piezas.length
      ? crearComposicion(almacen, { plantilla, piezas: piezas.slice(0, PIEZAS_EN_INICIO) }, crearConvertir(almacen, clave, recargar), "tablero--mini")
      : crear("div", { class: "tarjeta" }, crear("p", {}, "¿Qué te gustaría conseguir este año?"), crear("a", { class: "boton boton--secundario", href: "#/vision/tablero" }, "Empezar mi tablero")),
  );
}

/** Contenido de la pestaña «Mi tablero». `datos`: lo que devuelve `cargarTablero`. */
export function crearMiTablero(almacen, datos, vista, recargar) {
  const { clave, editable, piezas } = datos;
  return [
    piezas.length
      ? crear("div", { class: "ancho-completo" }, crearComposicion(almacen, datos, editable ? crearConvertir(almacen, clave, recargar) : null))
      : crearVacio(almacen, datos, recargar),
    editable && piezas.length ? crearEdicion(almacen, datos, recargar) : "",
    crearPeriodos(datos, vista, recargar),
  ];
}

function crearVacio(almacen, datos, recargar) {
  const { clave, esActual } = datos;
  const cuando = esActual ? `este ${esSemestre(clave) ? "semestre" : "año"}` : `en ${esSemestre(clave) ? "el " : ""}${nombreTablero(clave).toLowerCase()}`;
  return crear(
    "section",
    { class: "tarjeta vacio ancho-completo" },
    crear("h2", {}, `¿Qué te gustaría conseguir ${cuando}?`),
    crear("div", { class: "tablero__ejemplos" }, ...EJEMPLOS.map((id) => crear("img", { src: buscarDibujo(id).ruta, alt: "", width: 320, height: 240 }))),
    crearBotonesAnadir(almacen, datos, recargar),
  );
}

/** Otros tableros: los anteriores, que solo se miran, y en diciembre el que viene. */
function crearPeriodos({ clave, esActual, editable, anteriores, siguiente }, vista, recargar) {
  if (!anteriores.length && !siguiente) return "";
  const ver = (otra, foco) => {
    vista.otra = otra;
    recargar([foco, "tablero-otro"]);
  };
  const selector = crear(
    "select",
    { class: "campo", id: "tablero-otro", "data-foco": "tablero-otro" },
    ...(siguiente ? [crear("option", { value: siguiente }, nombreTablero(siguiente))] : []),
    crear("option", { value: "" }, "El de ahora"),
    ...anteriores.map((una) => crear("option", { value: una }, nombreTablero(una))),
  );
  selector.value = esActual ? "" : clave;
  selector.addEventListener("change", () => ver(selector.value || null, "tablero-otro"));
  const empezar = siguiente && esActual ? crearBoton(`Ir al tablero de ${nombreTablero(siguiente).toLowerCase()}`, () => ver(siguiente, "anadir-meta"), "boton boton--secundario") : "";
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Otros tableros"),
    empezar ? crear("p", {}, "Ya puedes empezar el que viene.") : "",
    empezar,
    crear("label", { class: "etiqueta", for: "tablero-otro" }, "Ver el tablero de"),
    selector,
    editable ? "" : crear("p", { class: "texto-suave" }, "Los anteriores solo se miran."),
  );
}

// --- Cambiarlo

function crearBotonesAnadir(almacen, datos, recargar) {
  const crearAnadir = (clase, texto, estilo = "boton boton--secundario") => {
    const boton = crearBoton(texto, async () => {
      if (await FORMULARIOS[clase](almacen, datos)) recargar([`anadir-${clase}`]);
    }, estilo);
    boton.dataset.foco = `anadir-${clase}`;
    boton.disabled = datos.piezas.length >= PIEZAS_MAXIMAS;
    return boton;
  };
  return crear("div", { class: "botones" }, crearAnadir("meta", "Añadir una meta", "boton"), crearAnadir("frase", "Añadir una frase"), crearAnadir("imagen", "Usar una imagen mía"));
}

function crearEdicion(almacen, datos, recargar) {
  const { clave, plantilla, piezas, objetivos } = datos;
  const editar = async (pieza) => {
    if (await FORMULARIOS[claseDe(pieza)](almacen, datos, pieza)) recargar([`editar-${pieza.id}`]);
  };
  const borrar = async (pieza) => {
    const nota = claseDe(pieza) === "imagen" ? "También se borra su imagen de Cauce. No se puede deshacer." : "No se puede deshacer.";
    if (!(await confirmar("¿Quitar esta pieza?", nota, "Quitar"))) return;
    if (await intentar(() => almacen.borrarPieza(clave, pieza.id))) recargar(["anadir-meta"]);
  };
  const crearFlecha = ({ id }, indice, nombre, paso) => {
    const icono = paso < 0 ? "subir" : "bajar";
    const boton = crearBotonIcono(icono, `${paso < 0 ? "Antes" : "Después"}: ${nombre}`, async () => {
      if (await intentar(() => almacen.moverPieza(clave, id, paso))) recargar(paso < 0 ? [`subir-${id}`, `bajar-${id}`] : [`bajar-${id}`, `subir-${id}`]);
    });
    boton.dataset.foco = `${icono}-${id}`;
    boton.disabled = !piezas[indice + paso];
    return boton;
  };
  const filas = piezas.map((pieza, indice) => {
    const nombre = pieza.texto || `Imagen ${indice + 1}`;
    const objetivo = objetivos.find(({ id }) => id === pieza.objetivoId);
    const botonEditar = crearBotonIcono("editar", `Cambiar: ${nombre}`, () => editar(pieza));
    botonEditar.dataset.foco = `editar-${pieza.id}`;
    return crear(
      "li",
      { class: "elemento" },
      crear("div", { class: "elemento__texto" }, crear("p", {}, nombre), objetivo ? crear("p", { class: "texto-suave" }, `Abre «${objetivo.titulo}»`) : ""),
      crear("div", { class: "elemento__acciones" }, crearFlecha(pieza, indice, nombre, -1), crearFlecha(pieza, indice, nombre, 1), botonEditar, crearBotonIcono("borrar", `Quitar: ${nombre}`, () => borrar(pieza))),
    );
  });
  const composicion = crear(
    "div",
    {},
    crear("p", { class: "etiqueta", id: "titulo-plantilla" }, "Composición"),
    crear(
      "div",
      { class: "botones", role: "group", "aria-labelledby": "titulo-plantilla" },
      ...PLANTILLAS.map(({ id, nombre }) => {
        const boton = crearBoton(nombre, async () => {
          if (await intentar(() => almacen.elegirPlantilla(clave, id))) recargar([`plantilla-${id}`]);
        }, "opcion");
        boton.setAttribute("aria-pressed", String(id === plantilla));
        boton.dataset.foco = `plantilla-${id}`;
        return boton;
      }),
    ),
    crear("p", { class: "texto-suave" }, "«Una grande» destaca la primera. Cambia el orden con las flechas."),
  );
  return crear(
    "section",
    { class: "tarjeta ancho-completo" },
    crear("h2", {}, `Piezas de ${nombreTablero(clave).toLowerCase()}`),
    crear("p", { class: "texto-suave" }, `${piezas.length} de ${PIEZAS_MAXIMAS}${piezas.length >= PIEZAS_MAXIMAS ? ". Quita una para añadir otra." : ""}`),
    crearBotonesAnadir(almacen, datos, recargar),
    piezas.length > 1 ? composicion : "",
    crear("ul", { class: "lista" }, ...filas),
  );
}

// --- Formularios

/**
 * Ventana con el formulario de una pieza. `crearPartes` devuelve lo que se ve, y cómo leerlo: { pieza, archivo }
 * o, si falta algo, { falta }. Devuelve si se ha guardado.
 */
function abrirFormulario(titulo, almacen, clave, crearPartes) {
  return abrirVentana(titulo, (cerrar) => {
    const { partes, leer } = crearPartes();
    const error = crear("p", { class: "formulario__error", role: "alert" });
    const formulario = crear(
      "form",
      { class: "pila" },
      ...partes,
      // Siempre a la vista, aunque la lista de dibujos sea larga.
      crear("div", { class: "pie-fijo" }, error, crear("div", { class: "botones" }, crear("button", { class: "boton", type: "submit" }, "Guardar"), crearBoton("Cancelar", () => cerrar(), "boton boton--secundario"))),
    );
    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const { pieza, archivo = null, falta } = await leer();
      error.textContent = falta ?? "";
      if (falta || !(await guardarConFoto(() => almacen.guardarPieza(clave, pieza, archivo)))) return;
      mostrarMensaje("Guardado.");
      cerrar(true);
    });
    return formulario;
  });
}

const crearCampoTexto = (etiqueta, texto, resto = { obligatorio: true }) => crearControl({ id: "texto", etiqueta, tipo: "texto", maximo: TEXTO_MAXIMO, ...resto }, texto);

/** Sin objetivos que elegir, no sale. */
function crearCampoObjetivo(objetivos, objetivoId, etiqueta = "Al tocarla, abrir el plan de") {
  if (!objetivos.length) return { nodo: "", leer: () => null };
  const campo = crearControl({ id: "objetivo", etiqueta, tipo: "objetivo" }, objetivoId, objetivos);
  return { nodo: campo.nodo, leer: () => campo.leer() || null };
}

const crearOpcion = (grupo, { id, nombre, ruta }, marcada) => {
  const opcion = crear("input", { type: "radio", name: grupo, value: id });
  opcion.checked = marcada;
  return crear("label", { class: "lamina" }, opcion, ruta ? crear("img", { src: ruta, alt: "", loading: "lazy" }) : crear("span", { class: "lamina__liso" }), crear("span", {}, nombre));
};
const leerOpcion = (nodo) => [...nodo.querySelectorAll("input")].find(({ checked }) => checked)?.value;

function abrirMeta(almacen, { clave, objetivos, figura }, { id, texto = "", foto = null, objetivoId = null } = {}) {
  return abrirFormulario(id ? "Cambiar la meta" : "Añadir una meta", almacen, clave, () => {
    const campoTexto = crearCampoTexto("Qué quiero conseguir", texto);
    const entrada = campoTexto.nodo.querySelector("input");
    const campoObjetivo = crearCampoObjetivo(objetivos, objetivoId, id ? "Su objetivo" : "O elige un objetivo que ya tengas");
    const opciones = new Map(dibujosPara({ figura, actual: foto }).map((uno) => [uno.id, crearOpcion("dibujo", uno, uno.id === foto)]));
    const cuadricula = crear("div", { class: "laminas" });
    // Los que encajan con lo escrito pasan delante. Nunca se marca ninguno solo.
    let orden = "";
    const ordenar = () => {
      const ids = dibujosPara({ texto: campoTexto.leer(), figura, actual: foto }).map((uno) => uno.id);
      if (ids.join() === orden) return;
      orden = ids.join();
      cuadricula.replaceChildren(...ids.map((uno) => opciones.get(uno)));
    };
    entrada.addEventListener("input", ordenar);
    ordenar();
    if (campoObjetivo.nodo) {
      campoObjetivo.nodo.querySelector("select").addEventListener("change", () => {
        const objetivo = objetivos.find((uno) => uno.id === campoObjetivo.leer());
        // Al cambiar una meta que ya tiene sus palabras, no se pisan.
        if (!objetivo || id) return;
        entrada.value = objetivo.titulo;
        entrada.dispatchEvent(new Event("input"));
      });
    }
    const dibujos = crear(
      "fieldset",
      { class: "grupo" },
      crear("legend", { class: "etiqueta" }, "El dibujo"),
      crear("p", { class: "texto-suave grupo__ayuda" }, "Primero salen los que encajan con lo que escribes."),
      cuadricula,
    );
    return {
      partes: [campoTexto.nodo, campoObjetivo.nodo, dibujos],
      leer: () => {
        const imagen = leerOpcion(cuadricula);
        return imagen ? { pieza: { id, tipo: "foto", imagen, texto: campoTexto.leer(), objetivoId: campoObjetivo.leer() } } : { falta: "Elige un dibujo." };
      },
    };
  });
}

function abrirFrase(almacen, { clave, objetivos }, { id, texto = "", foto = null, objetivoId = null } = {}) {
  return abrirFormulario(id ? "Cambiar la frase" : "Añadir una frase", almacen, clave, () => {
    const campoTexto = crearCampoTexto("Frase o palabra", texto);
    const campoObjetivo = crearCampoObjetivo(objetivos, objetivoId);
    const fondos = crear(
      "fieldset",
      { class: "grupo" },
      crear("legend", { class: "etiqueta" }, "El fondo"),
      crear("div", { class: "laminas" }, crearOpcion("fondo", { id: "", nombre: "Color liso" }, !foto)),
      ...TEMAS_LAMINA.map((tema) =>
        crear(
          "div",
          { role: "group", "aria-label": tema },
          crear("p", { class: "laminas__tema" }, tema),
          crear("div", { class: "laminas" }, ...LAMINAS.filter((una) => una.tema === tema).map((una) => crearOpcion("fondo", una, una.id === foto))),
        ),
      ),
    );
    return {
      partes: [campoTexto.nodo, campoObjetivo.nodo, fondos],
      leer: () => ({ pieza: { id, tipo: "texto", imagen: leerOpcion(fondos) || null, texto: campoTexto.leer(), objetivoId: campoObjetivo.leer() } }),
    };
  });
}

function abrirImagen(almacen, { clave, objetivos }, { id, texto = "", objetivoId = null } = {}) {
  return abrirFormulario(id ? "Cambiar la imagen" : "Usar una imagen mía", almacen, clave, () => {
    const imagen = crearCampoFoto(id ? "Poner otra imagen (opcional)" : "La imagen", TAMANO_PIEZA);
    const campoTexto = crearCampoTexto("Qué quiero conseguir", texto, { ayuda: "Sale debajo de la imagen." });
    const campoObjetivo = crearCampoObjetivo(objetivos, objetivoId);
    const aviso = crear("p", { class: "texto-suave" }, "Mejor sin fotos de personas, y menos de niños.");
    return {
      partes: [crear("div", {}, imagen.nodo, aviso), campoTexto.nodo, campoObjetivo.nodo],
      leer: async () => {
        const archivo = await imagen.leer();
        if (!archivo && !id) return { falta: "Elige una imagen." };
        return { archivo, pieza: { id, tipo: "foto", texto: campoTexto.leer(), objetivoId: campoObjetivo.leer() } };
      },
    };
  });
}

/** Una lámina suelta, de cuando se podían añadir: se cambia su texto y qué abre. */
function abrirLamina(almacen, { clave, objetivos }, { id, texto, foto, objetivoId }) {
  return abrirFormulario("Cambiar la lámina", almacen, clave, () => {
    const campoTexto = crearCampoTexto("Texto", texto || buscarLamina(foto)?.nombre);
    const campoObjetivo = crearCampoObjetivo(objetivos, objetivoId);
    return {
      partes: [campoTexto.nodo, campoObjetivo.nodo],
      leer: () => ({ pieza: { id, tipo: "foto", texto: campoTexto.leer(), objetivoId: campoObjetivo.leer() } }),
    };
  });
}

const FORMULARIOS = { meta: abrirMeta, frase: abrirFrase, imagen: abrirImagen, lamina: abrirLamina };
