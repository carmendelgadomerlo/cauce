// Ventanas para añadir, editar y borrar elementos de cualquier lista.
import { crear, crearBoton } from "../dom.js";
import { COLECCIONES, DIAS } from "../modulos/colecciones.js";
import { aClave } from "../plan/fechas.js";
import { mostrarError, mostrarMensaje } from "./mensajes.js";

/** Abre una ventana y espera a que se cierre. Devuelve con qué valor se cerró. */
export function abrirVentana(titulo, crearContenido) {
  return new Promise((resolver) => {
    const ventana = crear("dialog", { class: "ventana", "aria-labelledby": "titulo-ventana" });
    const cerrar = (valor = null) => {
      ventana.close();
      ventana.remove();
      resolver(valor);
    };
    ventana.append(crear("h2", { id: "titulo-ventana" }, titulo), crearContenido(cerrar));
    // Para cuando se cierra con Escape o al cambiar de pantalla. Si ya se había
    // cerrado con un botón, no cambia nada: una promesa solo se resuelve una vez.
    ventana.addEventListener("close", () => cerrar());
    document.body.append(ventana);
    ventana.showModal();
  });
}

export function confirmar(titulo, texto, accion) {
  return abrirVentana(titulo, (cerrar) =>
    crear(
      "div",
      { class: "pila" },
      crear("p", {}, texto),
      crear(
        "div",
        { class: "botones" },
        crearBoton("Cancelar", () => cerrar(), "boton boton--secundario"),
        crearBoton(accion, () => cerrar(true)),
      ),
    ),
  );
}

/** Pide confirmación y borra. Devuelve si se ha borrado. */
export async function borrarElemento(almacen, coleccion, elemento) {
  const definicion = COLECCIONES[coleccion];
  const notas = {
    objetivos: " Sus tareas se quedan, sin objetivo.",
    proyectos: elemento.objetivoId ? " Su objetivo se queda en Visión." : "",
  };
  const nota = notas[coleccion] ?? "";
  const seguro = await confirmar(
    `¿Borrar «${definicion.titulo(elemento)}»?`,
    `No se puede deshacer.${nota}`,
    "Borrar",
  );
  if (!seguro) return false;
  try {
    await almacen.borrar(coleccion, elemento.id);
  } catch {
    mostrarError("No he podido borrarlo. Vuelve a intentarlo.");
    return false;
  }
  mostrarMensaje("Borrado.");
  return true;
}

/**
 * Abre el formulario de una lista. Con `elemento.id`, edita; sin él, añade.
 * `titulo` y `guardar` permiten usar el mismo formulario para otra acción.
 * Devuelve "guardado", "borrado" o null si se cancela.
 */
export async function abrirEditor(almacen, coleccion, elemento = {}, { titulo, guardar } = {}) {
  const { campos: todos, singular } = COLECCIONES[coleccion];
  const ocultos = todos.filter((campo) => campo.oculto?.(elemento));
  const campos = todos.filter((campo) => !ocultos.includes(campo));
  const guardarElemento = guardar ?? ((valores) => almacen.guardar(coleccion, valores));
  let objetivos = [];
  if (campos.some((campo) => campo.tipo === "objetivo")) {
    try {
      objetivos = await almacen.cargarObjetivos();
    } catch {
      mostrarError("No he podido abrir el formulario. Vuelve a intentarlo.");
      return null;
    }
  }

  return abrirVentana(titulo ?? `${elemento.id ? "Editar" : "Añadir"} ${singular}`, (cerrar) => {
    const controles = campos.map((campo) => [campo.id, crearControl(campo, elemento[campo.id], objetivos)]);
    // Campos que solo tienen sentido con cierto valor en otro.
    for (const { id, depende } of campos.filter((campo) => campo.depende)) {
      const buscar = (idCampo) => controles.find(([uno]) => uno === idCampo)[1];
      const origen = buscar(depende.campo);
      const actualizar = () => {
        buscar(id).nodo.hidden = origen.leer() !== depende.valor;
      };
      origen.nodo.addEventListener("change", actualizar);
      actualizar();
    }
    const error = crear("p", { class: "formulario__error", role: "alert" });
    const formulario = crear("form", { class: "pila" }, ...controles.map(([, control]) => control.nodo), error);

    const botones = crear(
      "div",
      { class: "botones" },
      crear("button", { class: "boton", type: "submit" }, "Guardar"),
      crearBoton("Cancelar", () => cerrar(), "boton boton--secundario"),
    );
    if (elemento.id) {
      botones.append(
        crearBoton(
          "Borrar",
          async () => {
            if (await borrarElemento(almacen, coleccion, elemento)) cerrar("borrado");
          },
          "boton boton--secundario",
        ),
      );
    }
    formulario.append(botones);

    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const valores = Object.fromEntries([
        ...ocultos.map(({ id }) => [id, elemento[id]]),
        ...controles.map(([id, control]) => [id, control.leer()]),
      ]);
      try {
        await guardarElemento({ id: elemento.id, ...valores });
      } catch (fallo) {
        error.textContent = `No he podido guardar. ${fallo.message}`;
        return;
      }
      mostrarMensaje("Guardado.");
      cerrar("guardado");
    });
    return formulario;
  });
}

// --- Campos del formulario

export function crearControl(campo, valor, objetivos) {
  switch (campo.tipo) {
    case "duracion":
      return crearDuracion(campo, valor);
    case "casilla":
      return crearCasilla(campo, valor);
    case "dias":
      return crearVarios(campo, DIAS, valor);
    case "varios":
      return crearVarios(campo, campo.opciones, valor ?? campo.inicial);
    case "opcion":
      return crearSelector(campo, campo.opciones, valor ?? campo.inicial ?? campo.opciones[0].id);
    case "objetivo":
      return crearSelector(
        campo,
        [{ id: "", nombre: "Sin objetivo" }, ...objetivos.map(({ id, titulo }) => ({ id, nombre: titulo }))],
        valor ?? "",
      );
    default:
      return crearEntrada(campo, valor);
  }
}

const crearEtiqueta = (campo) => (campo.obligatorio || campo.sinMarca ? campo.etiqueta : `${campo.etiqueta} (opcional)`);

function crearEntrada(campo, valor) {
  const id = `campo-${campo.id}`;
  const entrada = crear("input", { class: "campo", id });
  if (campo.tipo === "texto") {
    entrada.type = "text";
    entrada.maxLength = campo.maximo;
    entrada.autocomplete = "off";
    entrada.value = valor ?? "";
    // Un texto con solo espacios cuenta como vacío.
    if (campo.obligatorio) {
      const revisar = () => entrada.setCustomValidity(entrada.value.trim() ? "" : "Escribe algo en este campo.");
      entrada.addEventListener("input", revisar);
      revisar();
    }
  } else if (campo.tipo === "fecha") {
    entrada.type = "date";
    entrada.value = valor ?? (campo.sinInicial ? "" : aClave(new Date()));
  } else if (campo.tipo === "importe") {
    entrada.type = "number";
    entrada.min = 0;
    entrada.max = campo.maximo;
    entrada.step = "0.01";
    entrada.inputMode = "decimal";
    entrada.value = valor ? valor / 100 : "";
  } else if (campo.tipo === "hora") {
    entrada.type = "time";
    entrada.value = valor ?? "";
  } else {
    entrada.type = "number";
    entrada.min = 0;
    entrada.max = campo.maximo;
    entrada.inputMode = "numeric";
    entrada.value = valor || "";
  }
  entrada.required = Boolean(campo.obligatorio);
  if (campo.ayuda) entrada.setAttribute("aria-describedby", `ayuda-${campo.id}`);
  return {
    nodo: crear(
      "div",
      {},
      crear("label", { class: "etiqueta", for: id }, crearEtiqueta(campo)),
      entrada,
      campo.ayuda ? crear("p", { class: "texto-suave", id: `ayuda-${campo.id}` }, campo.ayuda) : "",
    ),
    leer: () => {
      if (campo.tipo === "importe") return Math.round(Number(entrada.value) * 100);
      return campo.tipo === "entero" ? Number(entrada.value) : entrada.value;
    },
  };
}

function crearSelector(campo, opciones, valor) {
  const id = `campo-${campo.id}`;
  const selector = crear(
    "select",
    { class: "campo", id },
    ...opciones.map((opcion) => crear("option", { value: opcion.id }, opcion.nombre)),
  );
  selector.value = valor;
  return {
    nodo: crear("div", {}, crear("label", { class: "etiqueta", for: id }, campo.etiqueta), selector),
    leer: () => selector.value,
  };
}

function crearDuracion(campo, valor = 0) {
  const crearNumero = (nombre, maximo, cantidad) => {
    const entrada = crear("input", { class: "campo", type: "number", min: 0, max: maximo, inputmode: "numeric" });
    entrada.value = cantidad || "";
    entrada.placeholder = "0";
    return { entrada, nodo: crear("label", {}, entrada, ` ${nombre}`) };
  };
  const horas = crearNumero("horas", campo.maximo, Math.floor(valor / 60));
  const minutos = crearNumero("minutos", 59, valor % 60);
  const leer = () => Number(horas.entrada.value) * 60 + Number(minutos.entrada.value);

  if (campo.obligatorio) {
    const revisar = () => horas.entrada.setCustomValidity(leer() > 0 ? "" : "Indica cuánto dura.");
    horas.entrada.addEventListener("input", revisar);
    minutos.entrada.addEventListener("input", revisar);
    revisar();
  }
  const atributos = campo.ayuda ? { "aria-describedby": `ayuda-${campo.id}` } : {};
  return {
    nodo: crear(
      "fieldset",
      { class: "grupo", ...atributos },
      crear("legend", { class: "etiqueta" }, crearEtiqueta(campo)),
      campo.ayuda ? crear("p", { class: "texto-suave grupo__ayuda", id: `ayuda-${campo.id}` }, campo.ayuda) : "",
      crear("div", { class: "grupo__duracion" }, horas.nodo, minutos.nodo),
    ),
    leer,
  };
}

function crearCasilla(campo, valor = false) {
  const idAyuda = `ayuda-${campo.id}`;
  const casilla = crear("input", { class: "tarea__casilla", type: "checkbox", id: `campo-${campo.id}`, "aria-describedby": idAyuda });
  casilla.checked = valor;
  return {
    nodo: crear(
      "div",
      {},
      crear("label", { class: "casilla" }, casilla, campo.etiqueta),
      crear("p", { class: "texto-suave", id: idAyuda }, campo.ayuda),
    ),
    leer: () => casilla.checked,
  };
}

/** Varias casillas, como los días de la semana. */
function crearVarios(campo, opciones, valor = []) {
  const casillas = opciones.map((opcion) => {
    const casilla = crear("input", { class: "tarea__casilla", type: "checkbox", value: opcion.id, "aria-label": opcion.nombre });
    casilla.checked = valor.includes(opcion.id);
    return casilla;
  });
  const leer = () => casillas.filter((casilla) => casilla.checked).map((casilla) => Number(casilla.value));
  if (campo.obligatorio) {
    const revisar = () => casillas[0].setCustomValidity(leer().length ? "" : "Elige al menos un día.");
    for (const casilla of casillas) casilla.addEventListener("change", revisar);
    revisar();
  }
  return {
    nodo: crear(
      "fieldset",
      { class: "grupo" },
      crear("legend", { class: "etiqueta" }, crearEtiqueta(campo)),
      crear(
        "div",
        { class: "grupo__dias" },
        ...casillas.map((casilla, indice) => crear("label", { class: "dia" }, casilla, opciones[indice].corto)),
      ),
    ),
    leer,
  };
}
