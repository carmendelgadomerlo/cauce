// Controles que comparten Primeros pasos, Mis módulos y Ajustes.
import { crear } from "../dom.js";
import { MODULOS } from "../modulos/catalogo.js";
import { formatearDuracion } from "../plan/duracion.js";
import { intentar } from "./mensajes.js";

const MINUTOS_POR_OPCION = 30;
const HORAS_MAXIMAS = 12;

/** Módulos ya construidos, con interruptor. Con `conConfigurar`, los activos enlazan a su pantalla. */
export function crearListaModulos(almacen, preferencias, { conConfigurar = false } = {}) {
  const disponibles = MODULOS.filter((modulo) => modulo.disponible);
  return crear(
    "ul",
    { class: "lista" },
    ...disponibles.map((modulo) => crearModulo(almacen, preferencias, modulo, conConfigurar)),
  );
}

function crearModulo(almacen, preferencias, { id, nombre, descripcion, fijo, coleccion, configurable, ruta }, conConfigurar) {
  const control = crear("input", { class: "interruptor__control", type: "checkbox", role: "switch" });
  control.checked = preferencias.modulos.has(id);
  control.disabled = Boolean(fijo);

  const extra = crear("div", { class: "modulo__extra", "aria-live": "polite" });
  const actualizarExtra = () => {
    extra.replaceChildren();
    if (!conConfigurar || !(coleccion || configurable || ruta) || !control.checked) return;
    const vacio = preferencias.estaVacio(id) && !fijo;
    if (vacio) extra.append(crear("p", { class: "texto-suave" }, "Está activo, pero vacío. ¿Lo configuramos?"));
    if (ruta) {
      extra.append(crear("a", { class: "boton boton--secundario", href: ruta, "aria-label": `Abrir ${nombre}` }, "Abrir"));
      return;
    }
    extra.append(
      crear(
        "a",
        { class: vacio ? "boton" : "boton boton--secundario", href: `#/configurar/${id}`, "aria-label": `Configurar ${nombre}` },
        "Configurar",
      ),
    );
  };

  control.addEventListener("change", async () => {
    const activo = control.checked;
    const guardado = await intentar(
      () => almacen.activarModulo(id, activo),
      () => {
        control.checked = !activo;
      },
    );
    if (guardado) window.dispatchEvent(new Event("cauce:modulos"));
    actualizarExtra();
  });

  actualizarExtra();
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
    extra,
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
