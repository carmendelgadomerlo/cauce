// «Mi tablero»: el collage de un año o de un semestre, con sus piezas para ordenar y cambiar.
import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { LAMINAS, TEMAS_LAMINA } from "../modulos/laminas.js";
import { describirEscena, ESCENA_MAXIMA, nombreTablero, PIEZAS_MAXIMAS, PLANTILLAS, TEXTO_MAXIMO } from "../plan/tablero.js";
import { crearTituloSeccion } from "./comunes.js";
import { abrirVentana, confirmar, crearControl } from "./editor.js";
import { crearCampoFoto, crearFoto, guardarConFoto, rutaLamina, TAMANO_PIEZA } from "./fotos.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

const SIN_NOMBRE = "Imagen de tu tablero";

/** El collage. Las piezas con objetivo abren su plan. */
function crearComposicion(almacen, { plantilla, piezas }, clase = "") {
  return crear("ul", { class: `tablero tablero--${plantilla} ${clase}` }, ...piezas.map((pieza) => crearPieza(almacen, pieza)));
}

function crearPieza(almacen, { tipo, texto, foto, objetivoId }) {
  const sinFoto = () => crear("p", { class: "tablero__falta" }, "La imagen no está en este dispositivo");
  const contenido =
    tipo === "foto" ? crearFoto(almacen, foto, texto || SIN_NOMBRE, "tablero__foto", sinFoto) : crear("p", { class: "tablero__texto" }, texto);
  const pieza = crear("li", { class: `tablero__pieza tablero__pieza--${tipo}` });
  pieza.append(objetivoId ? crear("a", { href: `#/vision/${objetivoId}`, "aria-label": `${texto || SIN_NOMBRE}: ver su plan` }, contenido) : contenido);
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
      : crear("div", { class: "tarjeta" }, crear("p", {}, "Pon láminas y palabras de lo que quieres para este año."), crear("a", { class: "boton boton--secundario", href: "#/vision/tablero" }, "Empezar mi tablero")),
  );
}

/** Contenido de la pestaña «Mi tablero». `datos`: lo que devuelve `cargarTablero`. */
export function crearMiTablero(almacen, datos, vista, recargar) {
  const { clave, esActual, piezas, anteriores } = datos;
  return [
    piezas.length
      ? crear("div", { class: "ancho-completo" }, crearComposicion(almacen, datos))
      : crear("section", { class: "tarjeta vacio ancho-completo" }, crear("h2", {}, "Tu tablero está en blanco"), crear("p", {}, "Añade láminas, frases o palabras. Se colocan solas.")),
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
  const crearAnadir = (forma, texto, abrir, clase = "boton boton--secundario") => {
    const boton = crearBoton(texto, async () => {
      if (await abrir()) recargar([`anadir-${forma}`]);
    }, clase);
    boton.dataset.foco = `anadir-${forma}`;
    boton.disabled = lleno;
    return boton;
  };
  const editar = async (pieza) => {
    if (await abrirPieza(almacen, clave, pieza, objetivos)) recargar([`editar-${pieza.id}`]);
  };
  const borrar = async (pieza) => {
    if (!(await confirmar("¿Quitar esta pieza?", pieza.tipo === "foto" && !LAMINAS.some(({ id }) => id === pieza.foto) ? "También se borra su imagen de Cauce. No se puede deshacer." : "No se puede deshacer.", "Quitar"))) return;
    if (await intentar(() => almacen.borrarPieza(clave, pieza.id))) recargar(["anadir-lamina"]);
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
  return crear(
    "section",
    { class: "tarjeta ancho-completo" },
    crear("h2", {}, `Piezas de ${nombreTablero(clave).toLowerCase()}`),
    crear("p", { class: "texto-suave" }, `${piezas.length} de ${PIEZAS_MAXIMAS}${lleno ? ". Quita una para añadir otra." : ""}`),
    crear("div", { class: "botones" }, 
      crearAnadir("lamina", "Elegir una lámina", () => abrirLaminas(almacen, clave, objetivos), "boton"),
      crearAnadir("ia", "Crear con IA", () => abrirCrear(almacen, clave, objetivos)),
      crearAnadir("texto", "Frase o palabra", () => abrirPieza(almacen, clave, { tipo: "texto" }, objetivos)),
    ),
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

const crearCampoObjetivo = (objetivos, objetivoId = null) =>
  objetivos.length ? crearControl({ id: "objetivo", etiqueta: "Al tocarla, abrir el plan de", tipo: "objetivo" }, objetivoId, objetivos) : null;

/**
 * Formulario de una pieza. `leerPieza` devuelve { pieza, archivo } o, si falta algo, { falta }.
 * Al guardar, cierra la ventana.
 */
function crearFormulario(almacen, clave, cerrar, partes, leerPieza) {
  const error = crear("p", { class: "formulario__error", role: "alert" });
  const formulario = crear(
    "form",
    { class: "pila" },
    ...partes,
    error,
    crear("div", { class: "botones" }, crear("button", { class: "boton", type: "submit" }, "Guardar"), crearBoton("Cancelar", () => cerrar(), "boton boton--secundario")),
  );
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const { pieza, archivo = null, falta } = await leerPieza();
    error.textContent = falta ?? "";
    if (falta || !(await guardarConFoto(() => almacen.guardarPieza(clave, pieza, archivo)))) return;
    mostrarMensaje("Guardado.");
    cerrar(true);
  });
  return formulario;
}

/** Láminas de la app, por temas. Devuelve si se ha añadido una. */
function abrirLaminas(almacen, clave, objetivos) {
  return abrirVentana("Elegir una lámina", (cerrar) => {
    const campoObjetivo = crearCampoObjetivo(objetivos);
    const grupo = (tema) => {
      const suyas = LAMINAS.filter((una) => una.tema === tema);
      if (!suyas.length) return "";
      return crear(
        "fieldset",
        { class: "laminas" },
        crear("legend", { class: "etiqueta" }, tema),
        ...suyas.map(({ id, nombre }) =>
          crear(
            "label",
            { class: "lamina" },
            crear("input", { type: "radio", name: "lamina", value: id }),
            crear("img", { src: rutaLamina(id), alt: "", loading: "lazy" }),
            crear("span", {}, nombre),
          ),
        ),
      );
    };
    const temas = crear("div", { class: "pila" }, ...TEMAS_LAMINA.map(grupo));
    return crearFormulario(almacen, clave, cerrar, [temas, campoObjetivo?.nodo ?? ""], () => {
      const elegida = [...temas.querySelectorAll("input")].find(({ checked }) => checked);
      const lamina = LAMINAS.find(({ id }) => id === elegida?.value);
      if (!lamina) return { falta: "Elige una lámina." };
      return { pieza: { tipo: "foto", lamina: lamina.id, texto: lamina.nombre, objetivoId: campoObjetivo?.leer() || null } };
    });
  });
}

/**
 * Prepara una descripción para pegarla en un generador de imágenes y guarda la imagen que se traiga.
 * Cauce no se conecta a ningún sitio.
 */
function abrirCrear(almacen, clave, objetivos) {
  return abrirVentana("Crear con IA", (cerrar) => {
    const escena = crear("textarea", { class: "campo", id: "escena", rows: "3", maxlength: String(ESCENA_MAXIMA), "aria-describedby": "ayuda-escena" });
    const descripcion = crear("textarea", { class: "campo", id: "descripcion", rows: "7", readonly: "" });
    const copiar = crearBoton("Copiar la descripción", async () => {
      try {
        await navigator.clipboard.writeText(descripcion.value);
        mostrarMensaje("Copiada. Pégala en el generador que prefieras.");
      } catch {
        descripcion.focus();
        descripcion.select();
        mostrarMensaje("No he podido copiarla. Ya está seleccionada: cópiala tú.");
      }
    }, "boton boton--secundario");
    const preparar = () => {
      descripcion.value = describirEscena(escena.value);
      copiar.disabled = !descripcion.value;
    };
    escena.addEventListener("input", preparar);
    preparar();

    // Al elegir un objetivo, su título pasa al texto: así se ve todo lo que se va a copiar.
    const campoObjetivo = objetivos.length ? crearControl({ id: "objetivo", etiqueta: "O elige un objetivo tuyo", tipo: "objetivo", sinMarca: true }, null, objetivos) : null;
    campoObjetivo?.nodo.querySelector("select").addEventListener("change", () => {
      const objetivo = objetivos.find(({ id }) => id === campoObjetivo.leer());
      if (!objetivo) return;
      escena.value = objetivo.titulo;
      preparar();
    });

    const imagen = crearCampoFoto("Añadir la imagen creada", TAMANO_PIEZA);
    const partes = [
      crear("div", {}, crear("label", { class: "etiqueta", for: "escena" }, "Qué quieres ver"), escena, crear("p", { class: "texto-suave", id: "ayuda-escena" }, "Por ejemplo: una mesa junto a la ventana con libros y té.")),
      campoObjetivo ? crear("div", {}, campoObjetivo.nodo, crear("p", { class: "texto-suave" }, "La imagen abrirá su plan al tocarla.")) : "",
      crear(
        "div",
        {},
        crear("label", { class: "etiqueta", for: "descripcion" }, "Descripción para copiar"),
        descripcion,
        crear("p", { class: "texto-suave" }, "Pégala tú en el generador de imágenes que prefieras. Cauce no envía nada."),
        copiar,
      ),
      crear("div", {}, imagen.nodo, crear("p", { class: "texto-suave" }, "Mejor sin fotos de personas, y menos de niños. Describe la escena con palabras.")),
    ];
    return crearFormulario(almacen, clave, cerrar, partes, async () => {
      const archivo = await imagen.leer();
      if (!archivo) return { falta: "Añade la imagen creada." };
      return { archivo, pieza: { tipo: "foto", texto: escena.value.trim().slice(0, TEXTO_MAXIMO), objetivoId: campoObjetivo?.leer() || null } };
    });
  });
}

/** Frase o palabra nueva, o cambios en una pieza que ya está. Devuelve si se ha guardado. */
function abrirPieza(almacen, clave, { id, tipo, texto = "", objetivoId }, objetivos) {
  const esImagen = tipo === "foto";
  return abrirVentana(`${id ? "Cambiar" : "Añadir"} ${esImagen ? "imagen" : "frase o palabra"}`, (cerrar) => {
    const campoTexto = crearControl(
      esImagen
        ? { id: "texto", etiqueta: "Qué se ve", tipo: "texto", maximo: TEXTO_MAXIMO, ayuda: "Sirve para reconocerla en la lista y para los lectores de pantalla." }
        : { id: "texto", etiqueta: "Frase o palabra", tipo: "texto", maximo: TEXTO_MAXIMO, obligatorio: true },
      texto,
    );
    const campoObjetivo = crearCampoObjetivo(objetivos, objetivoId);
    return crearFormulario(almacen, clave, cerrar, [campoTexto.nodo, campoObjetivo?.nodo ?? ""], () => ({
      pieza: { id, tipo, texto: campoTexto.leer(), objetivoId: campoObjetivo?.leer() || null },
    }));
  });
}
