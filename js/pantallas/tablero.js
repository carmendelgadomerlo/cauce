// «Mi tablero»: el collage de un año o de un semestre, con sus piezas para ordenar y cambiar.
import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { nombreTablero, PIEZAS_MAXIMAS, PLANTILLAS, TEXTO_MAXIMO } from "../plan/tablero.js";
import { crearTituloSeccion } from "./comunes.js";
import { abrirVentana, confirmar, crearControl } from "./editor.js";
import { crearCampoFoto, crearFoto, guardarConFoto, TAMANO_PIEZA } from "./fotos.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

/** El collage. Las piezas con objetivo abren su plan. */
function crearComposicion(almacen, { plantilla, piezas }, clase = "") {
  return crear("ul", { class: `tablero tablero--${plantilla} ${clase}` }, ...piezas.map((pieza) => crearPieza(almacen, pieza)));
}

function crearPieza(almacen, { tipo, texto, foto, objetivoId }) {
  const sinFoto = () => crear("p", { class: "tablero__falta" }, "La foto no está en este dispositivo");
  const contenido =
    tipo === "foto" ? crearFoto(almacen, foto, texto || "Foto de tu tablero", "tablero__foto", sinFoto) : crear("p", { class: "tablero__texto" }, texto);
  const pieza = crear("li", { class: `tablero__pieza tablero__pieza--${tipo}` });
  pieza.append(objetivoId ? crear("a", { href: `#/vision/${objetivoId}`, "aria-label": `${texto || "Foto de tu tablero"}: ver su plan` }, contenido) : contenido);
  return pieza;
}

/** Versión pequeña para Inicio. */
export function crearTuTablero(almacen, { tablero }) {
  return crear(
    "section",
    { "aria-labelledby": "titulo-tablero" },
    crearTituloSeccion("titulo-tablero", "Tu tablero", { href: "#/vision/tablero", texto: "Abrir" }),
    tablero.piezas.length
      ? crearComposicion(almacen, tablero, "tablero--mini")
      : crear("div", { class: "tarjeta" }, crear("p", {}, "Pon fotos y palabras de lo que quieres para este año."), crear("a", { class: "boton boton--secundario", href: "#/vision/tablero" }, "Empezar mi tablero")),
  );
}

/** Contenido de la pestaña «Mi tablero». `datos`: lo que devuelve `cargarTablero`. */
export function crearMiTablero(almacen, datos, vista, recargar) {
  const { clave, esActual, piezas, anteriores } = datos;
  return [
    piezas.length
      ? crear("div", { class: "ancho-completo" }, crearComposicion(almacen, datos))
      : crear("section", { class: "tarjeta vacio ancho-completo" }, crear("h2", {}, "Tu tablero está en blanco"), crear("p", {}, "Añade fotos tuyas, frases o palabras. Se colocan solas.")),
    esActual ? crearEdicion(almacen, datos, recargar) : "",
    crearPeriodos(clave, esActual, anteriores, vista, recargar),
  ];
}

function crearPeriodos(clave, esActual, anteriores, vista, recargar) {
  if (!anteriores.length && esActual) return "";
  const selector = crear(
    "select",
    { class: "campo", id: "tablero-anterior", "data-foco": "tablero-anterior" },
    crear("option", { value: "" }, "El de ahora"),
    ...anteriores.map((una) => crear("option", { value: una }, nombreTablero(una))),
  );
  selector.value = esActual ? "" : clave;
  selector.addEventListener("change", () => {
    vista.anterior = selector.value || null;
    recargar(["tablero-anterior"]);
  });
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Otros tableros"),
    crear("label", { class: "etiqueta", for: "tablero-anterior" }, "Ver el tablero de"),
    selector,
    esActual ? "" : crear("p", { class: "texto-suave" }, "Los anteriores solo se miran."),
  );
}

function crearEdicion(almacen, { clave, plantilla, piezas, objetivos }, recargar) {
  const lleno = piezas.length >= PIEZAS_MAXIMAS;
  const crearAnadir = (tipo, texto) => {
    const boton = crearBoton(texto, () => editar({ tipo }), tipo === "foto" ? "boton" : "boton boton--secundario");
    boton.dataset.foco = `anadir-${tipo}`;
    boton.disabled = lleno;
    return boton;
  };
  const editar = async (pieza) => {
    if (await abrirPieza(almacen, clave, pieza, objetivos)) recargar([`editar-${pieza.id}`, `anadir-${pieza.tipo}`]);
  };
  const borrar = async (pieza) => {
    if (!(await confirmar("¿Quitar esta pieza?", pieza.tipo === "foto" ? "También se borra su foto de Cauce. No se puede deshacer." : "No se puede deshacer.", "Quitar"))) return;
    if (await intentar(() => almacen.borrarPieza(clave, pieza.id))) recargar(["anadir-foto"]);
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
    const nombre = pieza.texto || `Foto ${indice + 1}`;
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
  return crear(
    "section",
    { class: "tarjeta ancho-completo" },
    crear("h2", {}, `Piezas de ${nombreTablero(clave).toLowerCase()}`),
    crear("p", { class: "texto-suave" }, `${piezas.length} de ${PIEZAS_MAXIMAS}${lleno ? ". Quita una para añadir otra." : ""}`),
    crear("div", { class: "botones" }, crearAnadir("foto", "Añadir foto"), crearAnadir("texto", "Añadir frase o palabra")),
    piezas.length > 1
      ? crear(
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
        )
      : "",
    filas.length ? crear("ul", { class: "lista" }, ...filas) : "",
  );
}

/** Formulario de una pieza nueva o de una que ya está. Devuelve si se ha guardado. */
function abrirPieza(almacen, clave, { id, tipo, texto = "", objetivoId }, objetivos) {
  const esFoto = tipo === "foto";
  return abrirVentana(`${id ? "Cambiar" : "Añadir"} ${esFoto ? "foto" : "frase o palabra"}`, (cerrar) => {
    const campoFoto = esFoto ? crearCampoFoto(id ? "Cambiar por otra foto (opcional)" : "Foto", TAMANO_PIEZA) : null;
    const campoTexto = crearControl(
      esFoto
        ? { id: "texto", etiqueta: "Qué se ve", tipo: "texto", maximo: TEXTO_MAXIMO, ayuda: "Sirve para reconocerla en la lista y para los lectores de pantalla." }
        : { id: "texto", etiqueta: "Frase o palabra", tipo: "texto", maximo: TEXTO_MAXIMO, obligatorio: true },
      texto,
    );
    const campoObjetivo = objetivos.length ? crearControl({ id: "objetivo", etiqueta: "Al tocarla, abrir el plan de", tipo: "objetivo" }, objetivoId, objetivos) : null;
    const error = crear("p", { class: "formulario__error", role: "alert" });
    const formulario = crear(
      "form",
      { class: "pila" },
      campoFoto?.nodo ?? "",
      campoTexto.nodo,
      campoObjetivo?.nodo ?? "",
      error,
      crear("div", { class: "botones" }, crear("button", { class: "boton", type: "submit" }, "Guardar"), crearBoton("Cancelar", () => cerrar(), "boton boton--secundario")),
    );
    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const foto = (await campoFoto?.leer()) ?? null;
      if (esFoto && !id && !foto) {
        error.textContent = "Elige una foto.";
        return;
      }
      const pieza = { id, tipo, texto: campoTexto.leer(), objetivoId: campoObjetivo?.leer() || null };
      if (!(await guardarConFoto(() => almacen.guardarPieza(clave, pieza, foto)))) return;
      mostrarMensaje("Guardado.");
      cerrar(true);
    });
    return formulario;
  });
}
