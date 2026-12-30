import { crear } from "../dom.js";
import { textoVasos } from "../modulos/agua.js";
import { DIAS } from "../modulos/colecciones.js";
import { deClave } from "../plan/fechas.js";
import { crearFila, crearVacio, crearVolver, crearBarra, montarPantalla, textoHoras } from "./comunes.js";
import { crearAnio } from "./dias.js";
import { textoMarcados, textoPasos } from "./rutinas.js";

const formato = (opciones) => new Intl.DateTimeFormat("es-ES", opciones);
const dia = formato({ weekday: "long", day: "numeric" });
const diaMes = formato({ day: "numeric", month: "long" });
const mes = formato({ month: "long", year: "numeric" });

const lista = new Intl.ListFormat("es-ES");
const decimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

const PERIODOS = [
  { id: "semana", nombre: "Semana", titulo: "Últimos 7 días", etiqueta: (fecha) => dia.format(fecha) },
  { id: "mes", nombre: "Mes", titulo: "Últimas 4 semanas", etiqueta: (fecha) => `Semana del ${diaMes.format(fecha)}` },
  { id: "anio", nombre: "Año", titulo: "Últimos 12 meses", etiqueta: (fecha) => mes.format(fecha) },
];

export function mostrarEstadisticas(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Estadísticas",
    lineas: [crear("p", {}, "Cada semana es distinta. Esto es solo una foto."), crearVolver("#/mas", "Más")],
    clase: "pila",
    cargando: "Cargando tus estadísticas…",
    error: "No he podido cargar tus estadísticas",
    pedir: async () => ({ datos: await almacen.cargarEstadisticas(), dias: await almacen.cargarDias() }),
    pintar: ({ datos, dias }, { recargar }) => {
      const partes = crearEstadisticas(datos);
      // Un año vacío no dice nada: sale cuando hay algún día con algo hecho.
      if (dias && Object.keys(dias).length) partes.push(crearAnio(almacen, dias, recargar));
      return partes;
    },
  });
}

function crearEstadisticas(datos) {
  if (!datos) return [crearVacio("Aún no hay datos", "Cuando lleves unos días, verás aquí lo que has hecho.")];

  const energia = datos.energia ? [crearEnergia(datos.energia)] : [];
  // Puede haber energía marcada y nada más.
  if (!datos.semana) return energia;

  const resultado = crear("div", { class: "dos-columnas" });
  const elegir = (periodo) => resultado.replaceChildren(...crearPeriodo(periodo, datos[periodo.id]));

  const opciones = PERIODOS.map((periodo, indice) => {
    const control = crear("input", { class: "segmento__control", type: "radio", name: "periodo", value: periodo.id });
    control.checked = indice === 0;
    control.addEventListener("change", () => elegir(periodo));
    return crear("label", { class: "segmento" }, control, periodo.nombre);
  });

  elegir(PERIODOS[0]);
  return [
    crear("div", { class: "tarjeta segmentos", role: "radiogroup", "aria-label": "Periodo" }, ...opciones),
    resultado,
    ...energia,
  ];
}

function crearPeriodo({ titulo, etiqueta }, tramos) {
  const horas = tramos.map(({ fecha, hechos, minutos }) => ({ fecha, hechos, total: minutos }));
  const rutina = (id) => tramos.map((tramo) => ({ fecha: tramo.fecha, hechos: tramo[id].hechos, total: tramo[id].previstos }));
  const partes = [
    ...crearMedida(titulo, etiqueta, horas, { nombre: "Horas", texto: textoHoras }),
    ...crearMedida(titulo, etiqueta, rutina("sinTiempo"), { nombre: "Tareas sin tiempo", texto: textoMarcados }),
    ...crearMedida(titulo, etiqueta, rutina("paginas"), { nombre: "Páginas", texto: (hechas, total) => `${hechas} de ${total} páginas` }),
    ...crearMedida(titulo, etiqueta, rutina("agua"), { nombre: "Vasos de agua", texto: textoVasos }),
    ...crearMedida(titulo, etiqueta, rutina("suplementos"), { nombre: "Suplementos", texto: textoMarcados }),
    ...crearMedida(titulo, etiqueta, rutina("skincare"), { nombre: "Skincare", texto: textoPasos }),
  ];
  return partes.length ? partes : [crearVacio(titulo, "No había nada previsto.")];
}

/** Resumen y detalle de una medida: horas, vasos, suplementos o pasos. Lo hecho a medias cuenta su parte. */
function crearMedida(titulo, etiqueta, tramos, { nombre, texto }) {
  const total = tramos.reduce((suma, tramo) => suma + tramo.total, 0);
  const hechos = tramos.reduce((suma, tramo) => suma + tramo.hechos, 0);
  if (total === 0) return [];
  return [
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, nombre),
      crear("p", { class: "texto-suave" }, titulo),
      crear("p", { class: "texto-grande" }, texto(hechos, total)),
      crearBarra(`${nombre}, en total`, hechos, total),
      crear("p", { class: "texto-suave" }, `Has hecho el ${Math.round((hechos / total) * 100)} % de lo previsto.`),
    ),
    crear(
      "section",
      { class: "tarjeta" },
      crear("h2", {}, `${nombre}, en detalle`),
      crear(
        "ul",
        { class: "lista" },
        ...tramos
          .filter((tramo) => tramo.total > 0)
          .map((tramo) =>
            crearFila({ titulo: etiqueta(deClave(tramo.fecha)), hechos: tramo.hechos, minutos: tramo.total, texto, unidad: nombre }),
          ),
      ),
    ),
  ];
}

/** Energía media de cada día de la semana. Son observaciones, no consejos. */
function crearEnergia({ registros, medias, altos, bajos }) {
  const tarjeta = crear("section", { class: "tarjeta" }, crear("h2", {}, "Tu energía"));
  if (!medias) {
    const llevas = `Llevas ${registros} ${registros === 1 ? "registro" : "registros"}.`;
    tarjeta.append(
      crear("p", {}, `${llevas} Con cuatro semanas y al menos tres registros de cada día, verás aquí tus patrones.`),
    );
    return tarjeta;
  }
  tarjeta.append(
    crear("p", {}, describirPatron(altos, bajos)),
    crear("p", { class: "texto-suave" }, "Sale de lo que has marcado tú. No es un consejo de salud."),
    crear(
      "ul",
      { class: "lista" },
      ...medias.map(({ dia, media }) =>
        crearFila({
          titulo: DIAS[dia - 1].nombre,
          hechos: media,
          minutos: 5,
          texto: (valor) => `${decimal.format(valor)} de 5 de media`,
          unidad: "Energía",
        }),
      ),
    ),
  );
  return tarjeta;
}

/** «los lunes y los sábados». */
const nombrar = (dias) =>
  lista.format(dias.map((dia) => `los ${DIAS[dia - 1].nombre.toLowerCase()}${dia > 5 ? "s" : ""}`));

function describirPatron(altos, bajos) {
  if (altos.length && bajos.length) return `En tus registros, ${nombrar(altos)} sueles marcar más energía y ${nombrar(bajos)}, menos.`;
  if (altos.length) return `En tus registros, ${nombrar(altos)} sueles marcar más energía.`;
  if (bajos.length) return `En tus registros, ${nombrar(bajos)} sueles marcar menos energía.`;
  return "En tus registros, tu energía es parecida todos los días.";
}
