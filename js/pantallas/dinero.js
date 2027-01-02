// «Mi dinero»: cuánto hay en total, con saldos apuntados a mano. Sin bancos, sin precios y sin consejos.
import { crear, crearBoton, crearBotonIcono } from "../dom.js";
import { tipoDeCuenta } from "../modulos/colecciones.js";
import { DEUDA, DIAS_VIGENTE, recortarSerie } from "../plan/dinero.js";
import { deClave } from "../plan/fechas.js";
import { diasHasta } from "../plan/renovaciones.js";
import { crearBotonCifras, crearCifra, seVenCifras } from "./cifras.js";
import { crearApagado, crearVolver, formatearFecha, montarPantalla } from "./comunes.js";
import { crearGrafica } from "./dinero-grafica.js";
import { abrirAnteriores, abrirCuenta, abrirPonerAlDia, AVISO_NUMEROS } from "./dinero-ventanas.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

const PERIODOS = [
  { meses: 6, nombre: "6 meses" },
  { meses: 12, nombre: "Un año" },
  { meses: 0, nombre: "Todo" },
];

export function mostrarDinero(contenedor, almacen) {
  const vista = { meses: 12, ordenar: false, tabla: false, cerradas: false }; // Se mantiene al volver a pintar.
  return montarPantalla(contenedor, {
    titulo: "Mi dinero",
    lineas: [crear("p", {}, "Todo en un sitio, sin abrir cinco aplicaciones."), crearVolver("#/inicio", "Inicio")],
    clase: "pila",
    cargando: "Cargando tus cuentas…",
    error: "No he podido cargar tus cuentas",
    pedir: () => almacen.cargarDinero(),
    pintar: (dinero, { recargar }) => {
      const pantalla = { almacen, dinero, vista, recargar, visibles: seVenCifras(almacen) };
      const apagado = dinero.activo ? "" : crearApagado();
      if (!dinero.cuentas.length) return [apagado, crearPrimera(pantalla)];
      return [
        apagado,
        crear(
          "div",
          { class: "dinero" },
          crear("div", { class: "dinero__total" }, crearTotal(pantalla)),
          crear("div", { class: "dinero__linea" }, crearEvolucion(pantalla)),
          crear("div", { class: "dinero__cuentas" }, crearCuentas(pantalla)),
          crear("div", { class: "dinero__lado" }, crearDondeEsta(pantalla), crearGastosFijos(pantalla), crearOpciones(pantalla)),
        ),
      ];
    },
  });
}

/** Vuelve a pintar y cuenta lo que ha pasado. `cambio` es null si se ha cancelado. */
function terminar(cambio, { almacen, recargar, visibles }, foco) {
  // En una ventana también se pueden ver las cifras: si se cancela, la pantalla se entera igual.
  if (!cambio && visibles !== seVenCifras(almacen)) recargar(foco);
  if (!cambio) return;
  recargar(foco);
  if (!cambio.mensaje) return;
  mostrarMensaje(cambio.mensaje, cambio.deshacer ? async () => {
    await cambio.deshacer();
    recargar(foco);
  } : undefined);
}

/** Botón con `data-foco`, para no perder el sitio al volver a pintar. */
function crearAccion(texto, foco, alPulsar, clase) {
  const boton = crearBoton(texto, alPulsar, clase);
  boton.dataset.foco = foco;
  return boton;
}

const anadirCuenta = (pantalla) => async () => terminar(await abrirCuenta(pantalla.almacen), pantalla, ["anadir-cuenta"]);

const crearPrimera = (pantalla) =>
  crear(
    "section",
    { class: "tarjeta vacio" },
    crear("h2", {}, "Empieza con una cuenta"),
    crear("p", {}, "Ponle un nombre y escribe cuánto hay. Cuando quieras, entras y lo pones al día: aquí ves el total y cómo cambia."),
    crear("p", { class: "texto-suave" }, `Cauce no se conecta a tu banco ni te da consejos. ${AVISO_NUMEROS}`),
    crearAccion("Añadir una cuenta", "anadir-cuenta", anadirCuenta(pantalla)),
  );

const fechaCorta = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long" });
const textoDia = (dia, hoy) => (dia.slice(0, 4) === hoy.slice(0, 4) ? fechaCorta.format(deClave(dia)) : formatearFecha(dia));

/** De cuándo son las cifras. Si hace tiempo, lo dice sin más. */
export const textoCuando = (dia, hoy) => (diasHasta(hoy, dia) > DIAS_VIGENTE ? `Estas cifras son del ${textoDia(dia, hoy)}` : `Puesto al día el ${textoDia(dia, hoy)}`);

/** «+440,00 € desde la vez anterior». */
export function crearCambio(cambio, visibles) {
  if (cambio === null) return "";
  if (!cambio) return crear("p", {}, "Igual que la vez anterior");
  return crear("p", {}, crear("strong", {}, crearCifra(visibles, cambio, { signo: true })), " desde la vez anterior");
}

function crearTotal(pantalla) {
  const { almacen, dinero, visibles, recargar } = pantalla;
  const { total, cambio, dia, hoy, cuentas, saldos } = dinero;
  const poner = async (corregir) => terminar(await abrirPonerAlDia(almacen, dinero, corregir), pantalla, ["poner-al-dia"]);
  const anteriores = async () => {
    const elegido = await abrirAnteriores(almacen, dinero);
    if (elegido?.corregir) poner(elegido.corregir);
    else terminar(elegido, pantalla, ["anteriores", "poner-al-dia"]);
  };
  return crear(
    "section",
    { class: "tarjeta", "aria-labelledby": "titulo-total" },
    crear("div", { class: "dinero__cabecera" }, crear("h2", { id: "titulo-total" }, "En total"), crearBotonCifras(almacen, () => recargar(["cifras"]))),
    crear("p", { class: "dinero__cifra" }, crearCifra(visibles, total)),
    crearCambio(cambio, visibles),
    dia ? crear("p", { class: "texto-suave" }, textoCuando(dia, hoy)) : "",
    crear(
      "div",
      { class: "botones" },
      cuentas.some(({ abierta }) => abierta) ? crearAccion("Poner al día", "poner-al-dia", () => poner()) : "",
      Object.keys(saldos).length ? crearAccion("Ver anteriores", "anteriores", anteriores, "boton-texto") : "",
    ),
  );
}

// --- Cómo va cambiando

function crearEvolucion({ dinero: { serie, hoy }, vista, visibles }) {
  const titulo = crear("h2", {}, "Cómo va cambiando");
  if (serie.length < 2) return crear("section", { class: "tarjeta" }, titulo, crear("p", {}, "La línea saldrá cuando lo pongas al día otra vez, otro día. También puedes añadir ya un mes anterior."));
  const hueco = crear("div", { class: "pila" });
  const elegir = (meses) => {
    vista.meses = meses;
    const parte = recortarSerie(serie, meses, hoy);
    hueco.replaceChildren(
      ...(parte.length > 1 ? [crearGrafica(parte, visibles)] : [crear("p", {}, parte.length ? "En este tiempo solo hay un dato. Elige más tiempo para ver la línea." : "En este tiempo no lo has puesto al día. Elige más tiempo.")]),
      ...(parte.length ? [crearTabla(parte.filter(({ arrastrado }) => !arrastrado), visibles, vista)] : []),
    );
  };
  const opciones = PERIODOS.map(({ meses, nombre }) => {
    const control = crear("input", { class: "segmento__control", type: "radio", name: "tiempo", value: meses, "data-foco": `tiempo-${meses}` });
    control.checked = meses === vista.meses;
    control.addEventListener("change", () => elegir(meses));
    return crear("label", { class: "segmento" }, control, nombre);
  });
  elegir(vista.meses);
  return crear("section", { class: "tarjeta" }, titulo, crear("div", { class: "segmentos", role: "radiogroup", "aria-label": "Cuánto tiempo" }, ...opciones), hueco);
}

function crearTabla(serie, visibles, vista) {
  const celda = (contenido, clase = "") => crear("td", { class: clase }, contenido);
  const tabla = crear(
    "details",
    { class: "historial", ...(vista.tabla ? { open: "" } : {}) },
    crear("summary", {}, "Ver los datos en una tabla"),
    crear(
      "div",
      { class: "tabla", tabindex: 0, role: "region", "aria-label": "Total de cada día" },
      crear(
        "table",
        {},
        crear("thead", {}, crear("tr", {}, crear("th", { scope: "col" }, "Día"), crear("th", { scope: "col", class: "tabla__cifra" }, "Total"))),
        crear(
          "tbody",
          {},
          ...[...serie].reverse().map(({ dia, total, nuevas, cerradas }) => {
            const notas = [...nuevas.map((nombre) => `Nueva: ${nombre}`), ...cerradas.map((nombre) => `Cerrada: ${nombre}`)];
            return crear("tr", {}, crear("th", { scope: "row" }, formatearFecha(dia), ...notas.map((nota) => crear("span", { class: "tabla__nota" }, nota))), celda(crearCifra(visibles, total), "tabla__cifra"));
          }),
        ),
      ),
    ),
  );
  tabla.addEventListener("toggle", () => {
    vista.tabla = tabla.open;
  });
  return tabla;
}

// --- Mis cuentas

const crearColor = (tipo) => crear("span", { class: "color-tipo", "data-tipo": tipo, "aria-hidden": "true" });

function crearCuentas(pantalla) {
  const { dinero: { cuentas }, vista, recargar } = pantalla;
  const abiertas = cuentas.filter(({ abierta }) => abierta);
  const cerradas = cuentas.filter(({ abierta }) => !abierta);
  const ordenando = vista.ordenar && abiertas.length > 1;
  const ordenar = () => {
    vista.ordenar = !ordenando;
    recargar(["ordenar"]);
  };
  const lista = crear("ul", { class: "lista" }, ...abiertas.map((cuenta, indice) => crearCuenta(pantalla, cuenta, ordenando ? { antes: abiertas[indice - 1], despues: abiertas[indice + 1] } : null)));
  const aparte = crear("details", { class: "historial", ...(vista.cerradas ? { open: "" } : {}) }, crear("summary", {}, `Cerradas: ${cerradas.length}`), crear("ul", { class: "lista" }, ...cerradas.map((cuenta) => crearCuenta(pantalla, cuenta))));
  aparte.addEventListener("toggle", () => {
    vista.cerradas = aparte.open;
  });
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Mis cuentas"),
    abiertas.length ? lista : crear("p", {}, "No hay ninguna abierta."),
    cerradas.length ? aparte : "",
    crear(
      "div",
      { class: "botones" },
      crearAccion("Añadir una cuenta", "anadir-cuenta", anadirCuenta(pantalla), "boton boton--secundario"),
      abiertas.length > 1 ? crearAccion(ordenando ? "Terminar de ordenar" : "Ordenar", "ordenar", ordenar, "boton-texto") : "",
    ),
  );
}

/** Una cuenta. `orden`: las de al lado, cuando se están ordenando. */
function crearCuenta(pantalla, cuenta, orden = null) {
  const { almacen, visibles, recargar } = pantalla;
  const { id, nombre, tipo, nota, abierta, cerrada, ultimo, puesto } = cuenta;
  const foco = [`cuenta-${id}`, "anadir-cuenta"];
  const mover = (otra, sentido) => {
    const boton = crearBotonIcono(sentido, `${sentido === "subir" ? "Subir" : "Bajar"} «${nombre}»`, async () => {
      if (await intentar(() => almacen.intercambiar("cuentas", id, otra.id))) recargar([`${sentido}-${id}`, `${sentido === "subir" ? "bajar" : "subir"}-${id}`]);
    });
    boton.dataset.foco = `${sentido}-${id}`;
    boton.disabled = !otra;
    return boton;
  };
  const editar = crearBotonIcono("editar", `Editar «${nombre}»`, async () => terminar(await abrirCuenta(almacen, cuenta), pantalla, foco));
  editar.dataset.foco = foco[0];
  const reabrir = async () => {
    let deshacer;
    if (await intentar(async () => (deshacer = await almacen.cerrarCuenta(id, false)))) terminar({ mensaje: "Cuenta abierta otra vez.", deshacer }, pantalla, foco);
  };
  const diferencia = ultimo && puesto !== null ? ultimo.saldo - puesto : null;
  return crear(
    "li",
    { class: "cuenta" },
    crearColor(tipo),
    crear(
      "div",
      { class: "cuenta__nombre" },
      crear("p", {}, crear("strong", {}, nombre)),
      crear("p", { class: "texto-suave" }, [tipoDeCuenta(tipo), abierta ? "" : `cerrada el ${formatearFecha(cerrada)}`, nota].filter(Boolean).join(" · ")),
    ),
    orden ? "" : crear("p", { class: "cuenta__saldo" }, tipo === DEUDA && visibles && ultimo?.saldo ? crearCifra(true, -ultimo.saldo) : crearCifra(visibles, ultimo?.saldo ?? 0)),
    orden ? crear("div", { class: "cuenta__acciones" }, mover(orden.antes, "subir"), mover(orden.despues, "bajar")) : crear("div", { class: "cuenta__acciones" }, editar),
    diferencia === null || orden ? "" : crear("p", { class: "cuenta__aportado texto-suave" }, ...(diferencia ? [crearCifra(visibles, diferencia, { signo: true }), " sobre lo aportado"] : ["Igual que lo aportado"])),
    abierta ? "" : crear("div", { class: "cuenta__aportado" }, crearBoton("Volver a abrir", reabrir, "boton-texto")),
  );
}

// --- Dónde está, gastos fijos y opciones

function crearDondeEsta({ dinero: { reparto: { tipos, deudas } }, visibles }) {
  const barra = crear("div", { class: "reparto", "aria-hidden": "true" }, ...tipos.map(({ tipo, porcentaje }) => {
    const parte = crear("span", { class: "reparto__parte color-tipo", "data-tipo": tipo, title: `${tipoDeCuenta(tipo)}: ${textoPorcentaje(porcentaje)}` });
    parte.style.setProperty("--parte", Math.max(porcentaje, 1));
    return parte;
  }));
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Dónde está"),
    ...(tipos.length
      ? [barra, crear("ul", { class: "leyenda-tipos" }, ...tipos.map(({ tipo, porcentaje }) => crear("li", {}, crearColor(tipo), crear("span", {}, tipoDeCuenta(tipo)), crear("strong", {}, textoPorcentaje(porcentaje)))))]
      : [crear("p", {}, "Ahora mismo no hay saldo en ninguna cuenta.")]),
    deudas ? crear("p", { class: "leyenda-tipos__deudas" }, crearColor(DEUDA), crear("span", {}, "Deudas, aparte"), crear("strong", {}, crearCifra(visibles, -deudas))) : "",
  );
}
const textoPorcentaje = (porcentaje) => (porcentaje ? `${porcentaje} %` : "Menos del 1 %");

function crearGastosFijos({ dinero: { gastosFijos }, visibles }) {
  if (gastosFijos === null) return "";
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Gastos fijos"),
    gastosFijos ? crear("p", { class: "dinero__gastos" }, crearCifra(visibles, gastosFijos), " al mes") : "",
    crear(
      "p",
      { class: "texto-suave" },
      gastosFijos ? "Sale de las facturas y suscripciones que ya tienes en " : "Pon el importe de tus facturas y suscripciones en ",
      crear("a", { href: "#/recordatorios" }, "Recordatorios"),
      ".",
    ),
  );
}

/** El recordatorio mensual y la tarjeta de Inicio. Los dos, apagados de partida. */
function crearOpciones({ almacen, dinero: { recordatorio, enInicio, hoy }, recargar }) {
  const avisar = crear("input", { class: "tarea__casilla", type: "checkbox", "data-foco": "recordatorio-dinero" });
  avisar.checked = Boolean(recordatorio);
  const dia = crear("select", { class: "campo campo--corto", id: "dia-recordatorio", "data-foco": "dia-recordatorio" }, ...Array.from({ length: 31 }, (_, indice) => crear("option", { value: indice + 1 }, String(indice + 1))));
  dia.value = recordatorio?.dia ?? Number(hoy.slice(8));
  const guardar = async (foco) => {
    const hecho = await intentar(() => almacen.recordarDinero(avisar.checked ? Number(dia.value) : null));
    if (hecho) {
      window.dispatchEvent(new Event("cauce:modulos"));
      mostrarMensaje(avisar.checked ? "Te saldrá en Inicio ese día de cada mes." : "Recordatorio quitado.");
    }
    recargar([foco]);
  };
  avisar.addEventListener("change", () => guardar("recordatorio-dinero"));
  dia.addEventListener("change", () => guardar("dia-recordatorio"));

  const inicio = crear("input", { class: "tarea__casilla", type: "checkbox", "data-foco": "dinero-inicio" });
  inicio.checked = enInicio;
  inicio.addEventListener("change", async () => {
    await intentar(() => almacen.ponerDineroEnInicio(inicio.checked));
    recargar(["dinero-inicio"]);
  });
  return crear(
    "section",
    { class: "tarjeta" },
    crear("h2", {}, "Opciones"),
    crear("label", { class: "casilla" }, avisar, "Recordarme cada mes que lo ponga al día"),
    recordatorio ? crear("div", { class: "dinero__dia" }, crear("label", { class: "etiqueta", for: "dia-recordatorio" }, "Qué día del mes"), dia) : "",
    crear("label", { class: "casilla" }, inicio, "Enseñar el total en Inicio"),
  );
}
