// Guardados: enlaces de sitios y planes. Cauce solo guarda la dirección; no abre ni lee su contenido.
import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { COLECCIONES } from "../modulos/colecciones.js";
import { aClave } from "../plan/fechas.js";
import { separarGuardados } from "../plan/guardados.js";
import { crearApagado, crearTituloSeccion, crearVolver, formatearFecha, montarPantalla } from "./comunes.js";
import { abrirEditor, borrarElemento } from "./editor.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

export function mostrarGuardados(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Guardados",
    lineas: [crearVolver("#/inicio", "Inicio")],
    clase: "columnas",
    cargando: "Cargando tus enlaces…",
    error: "No he podido cargar tus enlaces",
    pedir: async () => ({ activo: (await almacen.cargarMenu()).has("guardados"), guardados: await almacen.listar("guardados") }),
    pintar: ({ activo, guardados }, { recargar }) => {
      const { planes, sitios, archivados } = separarGuardados(guardados, aClave(new Date()));
      const anadir = crearBoton("Añadir enlace", async () => {
        if (await abrirEditor(almacen, "guardados")) recargar(["anadir-guardado"]);
      });
      anadir.dataset.foco = "anadir-guardado";
      const crearGrupo = (titulo, lista, vacio) =>
        crear(
          "section",
          { class: "tarjeta" },
          crear("h2", {}, titulo),
          lista.length ? crear("ul", { class: "lista" }, ...lista.map((uno) => crearGuardado(almacen, uno, recargar, true))) : crear("p", { class: "texto-suave" }, vacio),
        );
      return [
        activo ? "" : crearApagado(),
        crear("section", { class: "tarjeta ancho-completo" }, crear("p", {}, "Pega un enlace y di si es un sitio al que ir o un plan con fecha."), anadir),
        crearGrupo("Planes", planes, "Ningún plan a la vista."),
        crearGrupo("Sitios", sitios, "Ningún sitio guardado."),
        archivados.length ? crearGrupo("Archivados", archivados, "") : "",
      ];
    },
  });
}

/** `completo`: con editar, borrar y marcar como visitado. En Inicio solo va «Me apetece». */
function crearGuardado(almacen, guardado, recargar, completo = false) {
  const { id, titulo, enlace, tipo, visitado, citaId, fecha } = guardado;
  const archivado = visitado || (tipo === "plan" && fecha < aClave(new Date()));
  const acciones = [];
  if (citaId) acciones.push(crear("p", { class: "marcado--hecho" }, "✓ En el calendario"));
  else if (!archivado) {
    const boton = crearBoton("Me apetece", () => pasarACalendario(almacen, guardado, recargar), "boton boton--secundario");
    boton.setAttribute("aria-label", `Me apetece: pasar «${titulo}» al calendario`);
    boton.dataset.foco = `apetece-${id}`;
    acciones.push(boton);
  }
  if (completo) {
    if (tipo === "sitio") {
      const boton = crearBoton(visitado ? "Aún no he ido" : "Visitado", async () => {
        if (!(await intentar(() => almacen.marcarVisitado(id, !visitado)))) return;
        recargar([`visitado-${id}`]);
        mostrarMensaje(visitado ? "Vuelve a tus sitios." : "Visitado. Pasa a Archivados.");
      }, "boton boton--secundario");
      boton.setAttribute("aria-label", `${visitado ? "Aún no he ido a" : "Marcar como visitado"} «${titulo}»`);
      boton.dataset.foco = `visitado-${id}`;
      acciones.push(boton);
    }
    acciones.push(
      crearBotonIcono("editar", `Editar «${titulo}»`, async () => {
        if (await abrirEditor(almacen, "guardados", guardado)) recargar(["anadir-guardado"]);
      }),
      crearBotonIcono("borrar", `Borrar «${titulo}»`, async () => {
        if (await borrarElemento(almacen, "guardados", guardado)) recargar(["anadir-guardado"]);
      }),
    );
  }
  return crear(
    "li",
    { class: "elemento" },
    crear(
      "div",
      { class: "elemento__texto" },
      enlace ? crear("a", { class: "enlace-suelto", href: enlace, target: "_blank", rel: "noopener noreferrer" }, titulo) : crear("p", {}, titulo),
      crear("p", { class: "texto-suave" }, COLECCIONES.guardados.detalle(guardado, formatearFecha)),
    ),
    crear("div", { class: "botones" }, ...acciones),
  );
}

/** Abre la cita ya rellena, para poner el día y la hora. */
async function pasarACalendario(almacen, { id, titulo, fecha, lugar, zona }, recargar) {
  const inicial = { titulo, nota: lugar || zona, ...(fecha ? { fecha } : {}) };
  const guardar = (cita) => almacen.pasarACalendario(id, cita);
  if (!(await abrirEditor(almacen, "citas", inicial, { titulo: "Pasar al calendario", guardar }))) return;
  window.dispatchEvent(new Event("cauce:modulos"));
  recargar();
}

/** Sección de Inicio: planes de esta semana y sitios de esta estación. */
export function crearTusGuardados(almacen, { guardados: { planes, sitios, total } }, recargar) {
  const visibles = [...planes, ...sitios];
  return crear(
    "section",
    { "aria-labelledby": "titulo-guardados" },
    crearTituloSeccion("titulo-guardados", "Por si te apetece", { href: "#/guardados", texto: "Guardados" }),
    crear(
      "div",
      { class: "tarjeta" },
      visibles.length
        ? crear("ul", { class: "lista" }, ...visibles.map((uno) => crearGuardado(almacen, uno, recargar)))
        : crear("p", {}, total ? "Nada para estos días." : "Guarda enlaces de sitios y planes, y te los enseño cuando pegan."),
    ),
  );
}
