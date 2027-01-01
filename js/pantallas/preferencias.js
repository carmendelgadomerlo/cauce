// Controles que comparten Primeros pasos, Mis módulos y Ajustes.
import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { buscarModulo, enZona, MODULOS, ZONAS } from "../modulos/catalogo.js";
import { MODOS_TAREA } from "../modulos/colecciones.js";
import { formatearDuracion } from "../plan/duracion.js";
import { abrirEditor, borrarElemento } from "./editor.js";
import { intentar } from "./mensajes.js";

const MINUTOS_POR_OPCION = 30;
const HORAS_MAXIMAS = 12;

/** Módulos ya construidos, con interruptor. */
export function crearListaModulos(almacen, preferencias, alCambiar = () => {}) {
  return crear("ul", { class: "lista" }, ...MODULOS.filter(({ disponible }) => disponible).map((modulo) => crearModulo(almacen, preferencias, modulo, alCambiar)));
}

function crearModulo(almacen, preferencias, { id, nombre, descripcion, fijo }, alCambiar) {
  const control = crear("input", { class: "interruptor__control", type: "checkbox", role: "switch", "data-foco": `modulo-${id}` });
  control.checked = preferencias.modulos.has(id);
  control.disabled = Boolean(fijo);
  control.addEventListener("change", async () => {
    const activo = control.checked;
    const volver = () => {
      control.checked = !activo;
    };
    if (!(await intentar(() => almacen.activarModulo(id, activo), volver))) return;
    window.dispatchEvent(new Event("cauce:modulos"));
    alCambiar(id);
  });
  return crear(
    "li",
    {},
    crear(
      "label",
      { class: "interruptor" },
      crear("span", { class: "interruptor__nombre" }, `${nombre} `, crear("span", { class: "interruptor__detalle" }, descripcion)),
      crear("span", { class: "interruptor__estado", "aria-hidden": "true" }),
      control,
    ),
  );
}

/** Los módulos que llegarán más adelante. */
export function crearListaProximos() {
  return crear(
    "ul",
    { class: "lista" },
    ...MODULOS.filter((modulo) => !modulo.disponible).map(({ nombre, descripcion }) =>
      crear("li", { class: "proxima" }, crear("p", {}, nombre), crear("p", { class: "texto-suave" }, descripcion)),
    ),
  );
}

/** Tarjeta para elegir el máximo de horas al día. */
export function crearHorasMaximas(almacen, preferencias) {
  const selector = crear("select", { class: "campo", id: "horas-maximas", "aria-describedby": "ayuda-horas" });
  for (let minutos = MINUTOS_POR_OPCION; minutos <= HORAS_MAXIMAS * 60; minutos += MINUTOS_POR_OPCION) {
    selector.append(crear("option", { value: minutos }, formatearDuracion(minutos)));
  }
  let guardado = preferencias.maximoDiario;
  selector.value = guardado;
  selector.addEventListener("change", async () => {
    const nuevo = Number(selector.value);
    const bien = await intentar(
      () => almacen.guardarMaximoDiario(nuevo),
      () => {
        selector.value = guardado;
      },
    );
    if (bien) guardado = nuevo;
  });
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, crear("label", { for: "horas-maximas" }, "Horas máximas al día")),
    crear("p", { id: "ayuda-horas" }, "Cauce no reparte más horas que estas en un mismo día, contando lo que ya tengas."),
    selector,
  );
}

const EXPLICACION_MODOS = {
  partir: "La tarea se puede partir, y lo que falta pasa a otro día.",
  completa: "No se parte: pasa entera al primer día con hueco.",
};

/** Tarjeta para elegir qué hacer con lo que no da tiempo. En cada tarea se puede cambiar. */
export function crearCuandoNoDaTiempo(almacen, { cuandoNoDaTiempo }) {
  const controles = MODOS_TAREA.map(({ id, nombre }) => {
    const control = crear("input", { class: "tarea__casilla", type: "radio", name: "cuando-no", value: id });
    control.checked = id === cuandoNoDaTiempo;
    return { id, nombre, control };
  });
  let guardado = cuandoNoDaTiempo;
  const pintar = () => {
    for (const { id, control } of controles) control.checked = id === guardado;
  };
  for (const { id, control } of controles) {
    control.addEventListener("change", async () => {
      if (await intentar(() => almacen.elegirCuandoNoDaTiempo(id))) guardado = id;
      pintar();
    });
  }
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", { id: "titulo-cuando-no" }, "Cuando no me da tiempo"),
    crear(
      "div",
      { role: "radiogroup", "aria-labelledby": "titulo-cuando-no" },
      ...controles.map(({ id, nombre, control }) =>
        crear("label", { class: "tarea" }, control, crear("span", { class: "tarea__texto" }, `${nombre} `, crear("span", { class: "tarea__detalle" }, EXPLICACION_MODOS[id]))),
      ),
    ),
    crear("p", { class: "texto-suave" }, "Se puede cambiar en una tarea concreta."),
  );
}

/** Orden en Inicio, dentro de cada zona. */
export function crearOrdenTarjetas(almacen, { tarjetas }, recargar) {
  const zonas = ZONAS.map((zona) => ({ ...zona, suyas: enZona(tarjetas, zona.id) })).filter(({ suyas }) => suyas.length > 1);
  if (!zonas.length) return "";
  const crearFlecha = (suyas, id, paso) => {
    const icono = paso < 0 ? "subir" : "bajar";
    const vecina = suyas[suyas.indexOf(id) + paso];
    const boton = crearBotonIcono(icono, `${paso < 0 ? "Subir" : "Bajar"} ${buscarModulo(id).nombre}`, async () => {
      const foco = paso < 0 ? [`subir-${id}`, `bajar-${id}`] : [`bajar-${id}`, `subir-${id}`];
      if (await intentar(() => almacen.moverTarjeta(id, vecina))) recargar(foco);
    });
    boton.dataset.foco = `${icono}-${id}`;
    boton.disabled = !vecina;
    return boton;
  };
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Orden en Inicio"),
    crear("p", {}, "Cada cosa se ordena dentro de su zona."),
    ...zonas.flatMap(({ id: zona, nombre, suyas }) => [
      crear("h3", { id: `zona-${zona}` }, nombre),
      crear(
        "ol",
        { class: "lista", "aria-labelledby": `zona-${zona}` },
        ...suyas.map((id) =>
          crear(
            "li",
            { class: "elemento" },
            crear("p", { class: "elemento__texto" }, buscarModulo(id).nombre),
            crear("div", { class: "elemento__acciones" }, crearFlecha(suyas, id, -1), crearFlecha(suyas, id, 1)),
          ),
        ),
      ),
    ]),
  );
}

/** Tarjeta para poner o cambiar el nombre. Es opcional. */
export function crearNombre(almacen, { nombre }) {
  const entrada = crear("input", { class: "campo", id: "nombre", type: "text", maxlength: 40, autocomplete: "off", "aria-describedby": "ayuda-nombre" });
  entrada.value = nombre;
  let guardado = nombre;
  entrada.addEventListener("change", async () => {
    const nuevo = entrada.value;
    const bien = await intentar(
      () => almacen.guardarNombre(nuevo),
      () => {
        entrada.value = guardado;
      },
    );
    if (bien) guardado = nuevo;
  });
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, crear("label", { for: "nombre" }, "Tu nombre")),
    crear("p", { id: "ayuda-nombre" }, `Es opcional y solo sirve para saludarte. Se guarda en ${almacen.enCuenta ? "tu cuenta" : "este navegador"}.`),
    entrada,
  );
}

const ORIGENES_FRASES = [
  { id: "todas", nombre: "Las de Cauce y las mías" },
  { id: "cauce", nombre: "Solo las de Cauce" },
  { id: "mias", nombre: "Solo las mías" },
  { id: "ninguna", nombre: "Ninguna" },
];

/** Tarjeta para elegir las frases del día y escribir las propias. */
export function crearFrases(almacen, { frases, misFrases }, recargar) {
  const selector = crear(
    "select",
    { class: "campo", id: "origen-frases" },
    ...ORIGENES_FRASES.map(({ id, nombre }) => crear("option", { value: id }, nombre)),
  );
  let guardado = frases;
  selector.value = frases;
  selector.addEventListener("change", async () => {
    const nuevo = selector.value;
    const bien = await intentar(
      () => almacen.elegirFrases(nuevo),
      () => {
        selector.value = guardado;
      },
    );
    if (bien) guardado = nuevo;
  });
  const editar = async (frase) => {
    if (await abrirEditor(almacen, "frases", frase)) recargar(["anadir-frase"]);
  };
  const borrar = async (frase) => {
    if (await borrarElemento(almacen, "frases", frase)) recargar(["anadir-frase"]);
  };
  const anadir = crearBoton("Añadir frase", () => editar());
  anadir.dataset.foco = "anadir-frase";
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Frases del día"),
    crear("div", {}, crear("label", { class: "etiqueta", for: "origen-frases" }, "Qué frases ver en Inicio"), selector),
    crear("h3", {}, "Mis frases"),
    misFrases.length
      ? crear(
          "ul",
          { class: "lista" },
          ...misFrases.map((frase) =>
            crear(
              "li",
              { class: "elemento" },
              crear("div", { class: "elemento__texto" }, crear("p", {}, frase.texto), frase.autor ? crear("p", { class: "texto-suave" }, frase.autor) : ""),
              crear(
                "div",
                { class: "elemento__acciones" },
                crearBotonIcono("editar", `Editar «${frase.texto}»`, () => editar(frase)),
                crearBotonIcono("borrar", `Borrar «${frase.texto}»`, () => borrar(frase)),
              ),
            ),
          ),
        )
      : crear("p", { class: "texto-suave" }, "Aún no has escrito ninguna."),
    anadir,
  );
}
