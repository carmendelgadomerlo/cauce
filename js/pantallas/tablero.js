// «Mi tablero»: se escribe lo que se quiere, un deseo por línea, y sale el collage hecho. Al tocar un trozo se cambia.
// El montaje está en js/plan/collage.js y el dibujo, en collage.js.
import { crear, crearBoton } from "../dom.js";
import { LAMINAS } from "../modulos/laminas.js";
import { buscarDibujo, dibujosPara, ETIQUETA_MAXIMA } from "../modulos/metas.js";
import { ALTO, ANCHO, crearPaginas } from "../plan/collage.js";
import { deseosMaximos, esDeLaApp, nombreTablero, otraSemilla, repartirDeseos, separarDeseos, TEXTO_MAXIMO } from "../plan/tablero.js";
import { crearLienzo } from "./collage.js";
import { crearTituloSeccion } from "./comunes.js";
import { abrirEditor, abrirVentana, confirmar, crearControl } from "./editor.js";
import { descargar } from "./exportar.js";
import { crearCampoFoto, crearFoto, guardarConFoto, TAMANO_PIEZA } from "./fotos.js";
import { intentar, mostrarError, mostrarMensaje } from "./mensajes.js";

const SIN_NOMBRE = "Una imagen tuya";
const ANCHO_EN_INICIO = 800;

const esSemestre = (clave) => clave.includes("-");
const nombrePieza = ({ texto, etiqueta }) => texto || etiqueta || SIN_NOMBRE;
const esPropia = ({ foto }) => Boolean(foto) && !esDeLaApp(foto);

/** «2027» o «el primer semestre de 2027». */
const periodoDe = (clave) => (esSemestre(clave) ? `el ${nombreTablero(clave).toLowerCase()}` : clave);

/** Lo que dice la nota del centro: el año y, si es de medio año, cuál. */
function tituloNota(clave) {
  const [anio, semestre] = clave.split("-");
  return semestre ? [anio, semestre === "1" ? "primer semestre" : "segundo semestre"] : [anio];
}

// --- En Inicio

/** El collage en pequeño, que abre Visión. */
export function crearTuTablero(almacen, { tablero }) {
  const { clave, piezas } = tablero;
  const cabecera = crearTituloSeccion("titulo-tablero", "Tu tablero", { href: "#/vision/tablero", texto: "Abrir" });
  if (!piezas.length) {
    return crear(
      "section",
      { "aria-labelledby": "titulo-tablero" },
      cabecera,
      crear("div", { class: "tarjeta" }, crear("p", {}, `¿Qué quieres para ${periodoDe(clave)}?`), crear("a", { class: "boton boton--secundario", href: "#/vision/tablero" }, "Crear mi vision board")),
    );
  }
  const [pagina] = crearPaginas(tablero);
  const { nodo } = crearLienzo(almacen, pagina, tituloNota(clave), { ancho: ANCHO_EN_INICIO });
  const nombre = `Tu vision board de ${nombreTablero(clave).toLowerCase()}: ${piezas.map(nombrePieza).join("; ")}`;
  return crear("section", { "aria-labelledby": "titulo-tablero" }, cabecera, crear("a", { class: "collage collage--mini", href: "#/vision/tablero", "aria-label": nombre }, nodo));
}

// --- En Visión

/** Contenido de la pestaña «Mi tablero». `datos`: lo que devuelve `cargarTablero`. */
export function crearMiTablero(almacen, datos, vista, recargar) {
  const { clave, editable, piezas } = datos;
  const paginas = piezas.length ? crearPaginas(datos).map((escena) => ({ escena, ...crearLienzo(almacen, escena, tituloNota(clave)) })) : [];
  const panel = crear(
    "div",
    { class: "vision-board__panel" },
    editable ? crearPanel(almacen, datos, paginas, recargar) : crear("section", { class: "tarjeta" }, crear("h2", {}, nombreTablero(clave)), ...crearBotonesImagen(clave, paginas)),
    piezas.length ? crearDeseos(datos) : "",
    crearPeriodos(datos, vista, recargar),
  );
  const collages = paginas.map((pagina, indice) => crearCollage(almacen, datos, pagina, paginas.length > 1 ? `Página ${indice + 1} de ${paginas.length}` : "", recargar));
  // El collage va delante del cuadro de escribir: en el móvil es lo primero que se ve.
  return [crear("div", { class: `ancho-completo vision-board${piezas.length ? "" : " vision-board--vacio"}` }, collages.length ? crear("div", { class: "vision-board__paginas" }, ...collages) : "", panel)];
}

/** Una página. Si se puede cambiar, encima de cada trozo va su botón. */
function crearCollage(almacen, datos, { escena, nodo }, titulo, recargar) {
  const botones = escena.trozos
    .filter(({ pieza }) => pieza)
    .map(({ x, y, ancho, alto, giro, pieza }) => {
      const boton = crearBoton("", () => abrirTrozo(almacen, datos, pieza, recargar), "collage__trozo");
      boton.setAttribute("aria-label", `Cambiar: ${nombrePieza(pieza)}`);
      boton.dataset.foco = `pieza-${pieza.id}`;
      const parte = (valor, total) => `${((valor / total) * 100).toFixed(2)}%`;
      Object.assign(boton.style, { left: parte(x, ANCHO), top: parte(y, ALTO), width: parte(ancho, ANCHO), height: parte(alto, ALTO), rotate: `${giro.toFixed(2)}deg` });
      return { boton, orden: datos.piezas.indexOf(pieza) };
    })
    .sort((uno, otro) => uno.orden - otro.orden)
    .map(({ boton }) => boton);
  return crear(
    "figure",
    { class: "collage" },
    nodo,
    ...(datos.editable ? botones : []),
    titulo ? crear("figcaption", { class: "collage__pagina" }, titulo) : "",
  );
}

/** El cuadro de escribir y los botones del collage. */
function crearPanel(almacen, datos, paginas, recargar) {
  const { clave, semilla, piezas, objetivos } = datos;
  const hay = piezas.length > 0;
  const maximo = deseosMaximos(piezas);
  const error = crear("p", { class: "formulario__error", role: "alert" });
  const cuadro = crear("textarea", { class: "campo deseos", id: "deseos", rows: 6, "data-foco": "deseos", "aria-describedby": "ayuda-deseos", placeholder: "Viajar\nComer mejor\nLeer más" });
  cuadro.value = piezas.map(({ texto }) => texto).filter(Boolean).join("\n");

  const escritos = new Set(piezas.map(({ objetivoId }) => objetivoId));
  const porTraer = objetivos.filter(({ id }) => !escritos.has(id));
  const traer = crear("select", { class: "campo", id: "traer-objetivo" }, crear("option", { value: "" }, "Elige uno"), ...porTraer.map(({ id, titulo }) => crear("option", { value: id }, titulo)));
  traer.addEventListener("change", () => {
    const objetivo = porTraer.find(({ id }) => id === traer.value);
    traer.value = "";
    const deseos = separarDeseos(cuadro.value);
    if (objetivo && !deseos.includes(objetivo.titulo)) cuadro.value = [...deseos, objetivo.titulo].join("\n");
  });

  const formulario = crear(
    "form",
    { class: "pila" },
    crear("label", { class: "etiqueta", for: "deseos" }, "Un deseo por línea"),
    cuadro,
    crear("p", { class: "texto-suave", id: "ayuda-deseos" }, `Hasta ${maximo}. Escríbelo como te salga.`),
    porTraer.length ? crear("div", {}, crear("label", { class: "etiqueta", for: "traer-objetivo" }, "O trae un objetivo que ya tengas"), traer) : "",
    error,
    crear("button", { class: "boton", type: "submit", "data-foco": "crear-collage" }, hay ? "Actualizar mi vision board" : "Crear mi vision board"),
  );
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const deseos = separarDeseos(cuadro.value);
    const largo = deseos.find((deseo) => deseo.length > TEXTO_MAXIMO);
    error.textContent = !deseos.length
      ? "Escribe al menos un deseo."
      : deseos.length > maximo
        ? `Caben ${maximo} deseos y has escrito ${deseos.length}. Quita o junta alguno.`
        : largo
          ? `Este es muy largo: «${largo.slice(0, 40)}…». Caben ${TEXTO_MAXIMO} letras.`
          : "";
    if (error.textContent) return;
    const { quitadas } = repartirDeseos(piezas, deseos);
    if (quitadas.length) {
      const nombres = new Intl.ListFormat("es-ES").format(quitadas.map(({ texto }) => `«${texto}»`));
      const nota = quitadas.some(esPropia) ? " También se borran de Cauce sus imágenes." : "";
      const varias = quitadas.length > 1;
      if (!(await confirmar(varias ? "¿Quitar estos deseos?" : "¿Quitar este deseo?", `Ya no ${varias ? "están" : "está"} en tu lista: ${nombres}.${nota} No se puede deshacer.`, "Quitar"))) return;
    }
    if (await intentar(() => almacen.crearCollage(clave, deseos))) recargar(["otra-composicion"]);
  });

  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, `¿Qué quieres para ${periodoDe(clave)}?`),
    hay ? "" : crear("p", {}, "Escribe lo que deseas y te monto el collage entero, con sus dibujos."),
    formulario,
    ...(hay ? [crearOtraComposicion(almacen, clave, semilla, recargar), ...crearBotonesImagen(clave, paginas)] : []),
  );
}

function crearOtraComposicion(almacen, clave, semilla, recargar) {
  const poner = async (nueva) => {
    if (!(await intentar(() => almacen.recomponer(clave, nueva)))) return false;
    recargar(["otra-composicion"]);
    return true;
  };
  const boton = crearBoton("Otra composición", async () => {
    if (await poner(otraSemilla(semilla))) mostrarMensaje("Composición cambiada.", () => poner(semilla));
  }, "boton boton--secundario");
  boton.dataset.foco = "otra-composicion";
  return boton;
}

/** Uno por página: la imagen es el mismo lienzo que se ve. */
const crearBotonesImagen = (clave, paginas) =>
  paginas.map(({ nodo, listo }, indice) =>
    crearBoton(paginas.length > 1 ? `Guardar la página ${indice + 1} como imagen` : "Guardar como imagen", async () => {
      await listo;
      const imagen = await new Promise((resolver) => (nodo.toBlob ? nodo.toBlob(resolver, "image/png") : resolver(null)));
      if (!imagen) {
        mostrarError("No he podido crear la imagen en este navegador.");
        return;
      }
      descargar(imagen, `vision-board-${clave}${indice ? `-${indice + 1}` : ""}.png`, "image/png");
      mostrarMensaje("Imagen descargada.");
    }, "boton boton--secundario"),
  );

/** El collage en texto: cada deseo entero, si está conseguido y su plan. */
function crearDeseos({ piezas }) {
  return crear(
    "section",
    { class: "tarjeta", "aria-labelledby": "titulo-deseos" },
    crear("h2", { id: "titulo-deseos" }, "Tus deseos"),
    crear(
      "ul",
      { class: "lista" },
      ...piezas.map((pieza) =>
        crear(
          "li",
          { class: "fila deseo" },
          crear("p", {}, nombrePieza(pieza), pieza.conseguida ? crear("span", { class: "deseo__marca" }, " ✓ Conseguido") : ""),
          pieza.objetivoId ? crear("a", { class: "enlace-suelto", href: `#/vision/${pieza.objetivoId}`, "aria-label": `Ver el plan de ${nombrePieza(pieza)}` }, "Ver su plan") : "",
        ),
      ),
    ),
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
  const empezar = siguiente && esActual ? crearBoton(`Ir al tablero de ${nombreTablero(siguiente).toLowerCase()}`, () => ver(siguiente, "deseos"), "boton boton--secundario") : "";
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

// --- Cambiar un trozo

/** Lo que se abre al tocar un trozo: cambiarlo, quitarlo o convertirlo en objetivo. */
async function abrirTrozo(almacen, datos, pieza, recargar) {
  const { clave } = datos;
  const resultado = await abrirVentana("Cambiar este trozo", (cerrar) => crearFormularioTrozo(almacen, datos, pieza, cerrar));
  if (resultado === "quitar") {
    const nota = esPropia(pieza) ? "También se borra su imagen de Cauce. No se puede deshacer." : "No se puede deshacer.";
    if (!(await confirmar(`¿Quitar «${nombrePieza(pieza)}»?`, nota, "Quitar"))) return;
    if (await intentar(() => almacen.borrarPieza(clave, pieza.id))) recargar(["deseos"]);
  } else if (resultado === "convertir") {
    const guardado = await abrirEditor(almacen, "objetivos", { titulo: pieza.texto, periodo: esSemestre(clave) ? "semestral" : "anual" }, {
      titulo: "Convertir en objetivo",
      guardar: (valores) => almacen.convertirPieza(clave, pieza.id, valores),
    });
    if (guardado) recargar([`pieza-${pieza.id}`]);
  } else if (resultado) recargar([`pieza-${pieza.id}`]);
}

const PROPIA = "propia";
const crearOpcion = ({ id, nombre, ruta, nodo }, marcada) => {
  const opcion = crear("input", { type: "radio", name: "dibujo", value: id });
  opcion.checked = marcada;
  return crear("label", { class: "lamina" }, opcion, nodo ?? (ruta ? crear("img", { src: ruta, alt: "", loading: "lazy" }) : crear("span", { class: "lamina__liso" })), crear("span", {}, nombre));
};

function crearFormularioTrozo(almacen, { clave, objetivos, figura }, pieza, cerrar) {
  const { id, texto, etiqueta, foto, objetivoId } = pieza;
  const campoTexto = crearControl({ id: "texto", etiqueta: "Tu deseo", tipo: "texto", maximo: TEXTO_MAXIMO, obligatorio: !esPropia(pieza) }, texto);
  const campoEtiqueta = crearControl({ id: "etiqueta", etiqueta: "Lo que pone en la cinta", tipo: "texto", maximo: ETIQUETA_MAXIMA }, etiqueta);
  const campoObjetivo = objetivos.length ? crearControl({ id: "objetivo", etiqueta: "Su objetivo", tipo: "objetivo" }, objetivoId, objetivos) : null;
  const campoFoto = crearCampoFoto("O usa una imagen tuya (opcional)", TAMANO_PIEZA);

  const actual = esPropia(pieza) ? PROPIA : (foto ?? "");
  const propia = esPropia(pieza)
    ? [crearOpcion({ id: PROPIA, nombre: "Tu imagen", nodo: crearFoto(almacen, foto, "", "", () => crear("span", { class: "lamina__liso" })) }, true)]
    : [];
  const dibujos = dibujosPara({ texto, figura, actual: foto }).map((uno) => crearOpcion(uno, uno.id === actual));
  const pinturas = crear(
    "details",
    { class: "grupo" },
    crear("summary", {}, "Mi deseo escrito sobre una pintura"),
    crear("div", { class: "laminas" }, crearOpcion({ id: "", nombre: "La que toque" }, actual === ""), ...LAMINAS.map((una) => crearOpcion(una, una.id === actual))),
  );
  pinturas.open = actual !== PROPIA && !buscarDibujo(actual);
  const imagenes = crear(
    "fieldset",
    { class: "grupo" },
    crear("legend", { class: "etiqueta" }, "El dibujo"),
    crear("p", { class: "texto-suave grupo__ayuda" }, "Primero salen los que encajan con tu deseo."),
    crear("div", { class: "laminas" }, ...propia, ...dibujos),
    pinturas,
  );

  // Al elegir otro dibujo, la cinta pone su nombre, salvo que se haya escrito uno.
  const entradaEtiqueta = campoEtiqueta.nodo.querySelector("input");
  let puesta = buscarDibujo(foto)?.etiqueta ?? "";
  imagenes.addEventListener("change", ({ target }) => {
    const nueva = buscarDibujo(target.value)?.etiqueta ?? "";
    if (entradaEtiqueta.value && entradaEtiqueta.value !== puesta) return;
    entradaEtiqueta.value = nueva;
    puesta = nueva;
  });

  const error = crear("p", { class: "formulario__error", role: "alert" });
  const formulario = crear(
    "form",
    { class: "pila" },
    campoTexto.nodo,
    campoEtiqueta.nodo,
    campoObjetivo?.nodo ?? "",
    crear(
      "div",
      { class: "botones" },
      objetivoId ? crear("a", { class: "enlace-suelto", href: `#/vision/${objetivoId}` }, "Ver su plan") : "",
      !objetivoId && texto ? crearBoton("Convertir en objetivo", () => cerrar("convertir"), "boton-texto") : "",
      crearBoton("Quitar del tablero", () => cerrar("quitar"), "boton-texto"),
    ),
    imagenes,
    crear("div", {}, campoFoto.nodo, crear("p", { class: "texto-suave" }, "Mejor sin fotos de personas, y menos de niños.")),
    // Siempre a la vista, aunque la lista de dibujos sea larga.
    crear("div", { class: "pie-fijo" }, error, crear("div", { class: "botones" }, crear("button", { class: "boton", type: "submit" }, "Guardar"), crearBoton("Cancelar", () => cerrar(), "boton boton--secundario"))),
  );
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const archivo = await campoFoto.leer();
    const elegida = [...imagenes.querySelectorAll("input")].find(({ checked }) => checked)?.value ?? actual;
    const nueva = { id, texto: campoTexto.leer(), etiqueta: campoEtiqueta.leer(), objetivoId: campoObjetivo ? campoObjetivo.leer() || null : null };
    if (!archivo && elegida !== actual) nueva.imagen = elegida || null;
    error.textContent = nueva.texto || archivo || elegida === PROPIA ? "" : "Escribe tu deseo.";
    if (error.textContent || !(await guardarConFoto(() => almacen.guardarPieza(clave, nueva, archivo)))) return;
    mostrarMensaje("Guardado.");
    cerrar("guardado");
  });
  return formulario;
}
