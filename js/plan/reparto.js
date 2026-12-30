// Reparto de las horas que faltan de cada objetivo entre los días que quedan.
// El plan no se guarda: se calcula siempre a partir de lo hecho, así que lo que no se
// hizo ayer vuelve a repartirse solo y no puede duplicarse. Solo se guarda la lista de hoy.
import { actividadesPrevistas, conservarHechas } from "./actividades.js";
import { estaEmpezada, minutosHechosDe, minutosPrevistosDe } from "./duracion.js";
import { patronEnergia } from "./energia.js";
import { diaSemana, limitesSemana, sumarDias } from "./fechas.js";

export const BLOQUE = 30; // minutos
const DIAS_MAXIMOS = 3650; // Límite para fechas muy lejanas.
export const ORDEN_PRIORIDAD = { alta: 0, media: 1, baja: 2 };

/** Sin nada aligerado. Ver js/plan/aligerar.js. */
export const crearAligerado = () => ({ dia: null, minutos: 0, objetivos: [], visto: false });

const sumarMinutos = (lista) => lista.reduce((suma, uno) => suma + uno.minutos, 0);
const esBloque = (actividad) => Boolean(actividad.objetivoId);

/** Si el objetivo viene de un proyecto en pausa o terminado. Entonces no se reparten sus horas. */
export const estaParado = (datos, objetivoId) =>
  datos.proyectos.some(
    (proyecto) => proyecto.objetivoId === objetivoId && ["en-pausa", "terminado"].includes(proyecto.estado),
  );

function contarDias(desde, hasta) {
  let dias = 0;
  for (let dia = desde; dia <= hasta; dia = sumarDias(dia, 1)) dias += 1;
  return dias;
}

/**
 * Bloques hechos o empezados, de cualquier día: [{ fecha, objetivoId, minutos }].
 * Con `hoy`, los de ese día cuentan enteros: lo que les falta sigue previsto para hoy.
 */
export function bloquesHechos(datos, hoy = null) {
  return Object.entries(datos.actividades).flatMap(([fecha, lista]) =>
    lista
      .filter((actividad) => estaEmpezada(actividad) && esBloque(actividad))
      .map((actividad) => ({
        fecha,
        objetivoId: actividad.objetivoId,
        minutos: fecha === hoy ? minutosPrevistosDe(actividad) : minutosHechosDe(actividad),
      })),
  );
}

/** Lo que ponen deporte y lectura hoy, respetando lo ya marcado. */
const otrasDeHoy = (datos, hoy) =>
  conservarHechas(
    (datos.actividades[hoy] ?? []).filter((actividad) => !esBloque(actividad)),
    actividadesPrevistas(datos, hoy),
  );

/**
 * Horas de una semana para un objetivo que se mide por semanas. Si el objetivo empieza o
 * termina a mitad de semana, la meta es la parte que corresponde a esos días.
 */
function metaSemanal(objetivo, lunes, domingo) {
  const desde = objetivo.semanalDesde > lunes ? objetivo.semanalDesde : lunes;
  const hasta = objetivo.fechaLimite < domingo ? objetivo.fechaLimite : domingo;
  const dias = contarDias(desde, hasta);
  if (dias === 0) return 0;
  if (dias === 7) return objetivo.minutosSemana;
  return Math.max(BLOQUE, Math.round((objetivo.minutosSemana * dias) / 7 / BLOQUE) * BLOQUE);
}

/** Meta y horas hechas de un objetivo en la semana de `hoy`. */
export function avanceSemanal(datos, objetivo, hoy) {
  const { lunes, domingo } = limitesSemana(hoy);
  const enSemana = ({ fecha, objetivoId }) => objetivoId === objetivo.id && fecha >= lunes && fecha <= domingo;
  return {
    minutos: metaSemanal(objetivo, lunes, domingo),
    hechos:
      sumarMinutos(datos.tareas.filter((tarea) => tarea.hecha && enSemana(tarea))) +
      sumarMinutos(bloquesHechos(datos).filter(enSemana)),
  };
}

/**
 * Pone `minutos` en `dias`, de bloque en bloque y dando vueltas para que quede parejo.
 * Los primeros días reciben antes. `turnos` son listas de días: hasta que una no se llena, no se
 * pasa a la siguiente, y un día repetido recibe más. Devuelve los minutos que no han cabido.
 */
function colocar(minutos, dias, libre, poner, turnos = [dias]) {
  let resto = minutos;
  const usados = new Set();
  const asignar = (dia, cantidad) => {
    poner(dia, cantidad);
    libre.set(dia, libre.get(dia) - cantidad);
    usados.add(dia);
    resto -= cantidad;
  };

  for (const turno of turnos) {
    let quedaSitio = true;
    while (resto >= BLOQUE && quedaSitio) {
      quedaSitio = false;
      for (const dia of turno) {
        if (resto < BLOQUE) break;
        if (libre.get(dia) < BLOQUE) continue;
        asignar(dia, BLOQUE);
        quedaSitio = true;
      }
    }
  }
  // Lo que no llega a un bloque alarga uno que ya existe.
  for (const dia of dias) {
    if (resto > 0 && usados.has(dia) && libre.get(dia) > 0) asignar(dia, Math.min(resto, libre.get(dia)));
  }
  // Si no hay ninguno que alargar, queda un bloque corto.
  if (resto > 0 && resto < BLOQUE) {
    const dia = dias.find((uno) => libre.get(uno) >= resto);
    if (dia) asignar(dia, resto);
  }
  return Math.max(0, resto);
}

/** Horas máximas de un día: las de Ajustes o, si ese día se ha ampliado, las suyas. */
const maximoDe = ({ preferencias, ampliados }, dia) => Math.max(preferencias.maximoDiario, ampliados[dia] ?? 0);

/** Minutos libres de cada día, de `hoy` a `ultimo`, sin contar los bloques por hacer. */
export function minutosLibres(datos, hoy, ultimo) {
  const libre = new Map();
  for (const [dia, ocupado] of minutosOcupados(datos, hoy, ultimo)) libre.set(dia, Math.max(0, maximoDe(datos, dia) - ocupado));
  return libre;
}

/** Minutos ocupados de cada día, de `hoy` a `ultimo`, sin contar los bloques por hacer. */
export function minutosOcupados(datos, hoy, ultimo) {
  const ocupado = new Map();
  const ocupar = (dia, minutos) => ocupado.set(dia, (ocupado.get(dia) ?? 0) + minutos);
  for (const tarea of datos.tareas) ocupar(tarea.fecha, tarea.minutos);
  for (const bloque of bloquesHechos(datos, hoy)) if (bloque.fecha === hoy) ocupar(hoy, bloque.minutos);
  if (datos.aligerado.dia === hoy) ocupar(hoy, datos.aligerado.minutos);
  const total = new Map();
  for (let dia = hoy; dia <= ultimo && total.size < DIAS_MAXIMOS; dia = sumarDias(dia, 1)) {
    const otras = dia === hoy ? otrasDeHoy(datos, hoy) : actividadesPrevistas(datos, dia);
    total.set(dia, (ocupado.get(dia) ?? 0) + otras.reduce((suma, una) => suma + minutosPrevistosDe(una), 0));
  }
  return total;
}

/** Lo exigente va antes a los días altos y deja los bajos para el final. Lo ligero, al revés. */
function crearTurnos(dias, exigente, { altos, bajos }) {
  const [mejores, peores] = exigente ? [altos, bajos] : [bajos, altos];
  const esMejor = (dia) => mejores.includes(diaSemana(dia));
  const esPeor = (dia) => peores.includes(diaSemana(dia));
  return [[...dias.filter((dia) => !esPeor(dia)), ...dias.filter(esMejor)], dias.filter(esPeor)];
}

/**
 * Reparte las horas desde `hoy`. Nunca supera el máximo diario, contando lo que ya hay cada día.
 * Orden: fecha límite más cercana, después prioridad y después antigüedad.
 * Si hay un patrón de energía, lo usa solo cuando a ningún objetivo le faltan más horas por ello.
 * Devuelve `porDia` (día → [{ objetivoId, minutos }]) y `falta` (objetivo → minutos que no caben).
 */
export function repartir(datos, hoy) {
  const normal = calcularReparto(datos, hoy);
  const patron = patronEnergia(datos, hoy);
  if (!patron) return normal;
  const conEnergia = calcularReparto(datos, hoy, patron);
  const llegaPeor = [...conEnergia.falta].some(([id, minutos]) => minutos > (normal.falta.get(id) ?? 0));
  return llegaPeor ? normal : conEnergia;
}

function calcularReparto(datos, hoy, patron = null) {
  const porDia = new Map();
  const falta = new Map();
  if (!datos.preferencias.modulos.includes("vision")) return { porDia, falta };

  const objetivos = datos.objetivos
    .map((objetivo, indice) => ({ objetivo, indice }))
    .filter(({ objetivo }) => (objetivo.minutos || objetivo.minutosSemana) && !objetivo.conseguido && !estaParado(datos, objetivo.id))
    .sort(
      (una, otra) =>
        una.objetivo.fechaLimite.localeCompare(otra.objetivo.fechaLimite) ||
        ORDEN_PRIORIDAD[una.objetivo.prioridad] - ORDEN_PRIORIDAD[otra.objetivo.prioridad] ||
        una.indice - otra.indice,
    )
    .map(({ objetivo }) => objetivo);
  if (objetivos.length === 0) return { porDia, falta };

  const hechos = bloquesHechos(datos, hoy);
  const libre = minutosLibres(datos, hoy, objetivos.at(-1).fechaLimite);
  const todos = [...libre.keys()];

  for (const objetivo of objetivos) {
    const suyo = ({ objetivoId }) => objetivoId === objetivo.id;
    const tareas = datos.tareas.filter(suyo);
    const bloques = hechos.filter(suyo);
    // Si hoy ya ha hecho su bloque, o se ha aligerado el día, hoy no se le pone otro.
    const aligerado = datos.aligerado.dia === hoy && datos.aligerado.objetivos.some((uno) => uno.id === objetivo.id);
    const yaHoy = aligerado || bloques.some((bloque) => bloque.fecha === hoy);
    const poner = (dia, minutos) => {
      const lista = porDia.get(dia) ?? [];
      const bloque = lista.find(suyo);
      if (bloque) bloque.minutos += minutos;
      else porDia.set(dia, [...lista, { objetivoId: objetivo.id, minutos }]);
    };
    const colocarSuyo = (minutos, dias) =>
      colocar(minutos, dias, libre, poner, patron ? crearTurnos(dias, objetivo.exigente, patron) : undefined);
    const disponibles = (desde, hasta) =>
      todos.filter((dia) => dia >= desde && dia <= hasta && !(yaHoy && dia === hoy));
    // Ya cubierto: lo hecho y las tareas suyas que tienen día de hoy en adelante.
    const cubierto = (desde, hasta) =>
      sumarMinutos(
        tareas.filter(({ fecha, hecha }) => fecha >= desde && fecha <= hasta && (hecha || fecha >= hoy)),
      ) + sumarMinutos(bloques.filter(({ fecha }) => fecha >= desde && fecha <= hasta));

    if (objetivo.minutos) {
      const hechasDespues = sumarMinutos(tareas.filter((tarea) => tarea.hecha && tarea.fecha > objetivo.fechaLimite));
      const pendiente = objetivo.minutos - cubierto("", objetivo.fechaLimite) - hechasDespues;
      if (pendiente > 0) falta.set(objetivo.id, colocarSuyo(pendiente, disponibles(hoy, objetivo.fechaLimite)));
      continue;
    }
    for (let { lunes, domingo } = limitesSemana(hoy); lunes <= objetivo.fechaLimite && libre.has(lunes < hoy ? hoy : lunes); ) {
      const hasta = objetivo.fechaLimite < domingo ? objetivo.fechaLimite : domingo;
      const pendiente = metaSemanal(objetivo, lunes, domingo) - cubierto(lunes, domingo);
      const resto = pendiente > 0 ? colocarSuyo(pendiente, disponibles(lunes < hoy ? hoy : lunes, hasta)) : 0;
      // De los que van por semanas solo se avisa de la semana actual.
      if (lunes <= hoy) falta.set(objetivo.id, resto);
      ({ lunes, domingo } = limitesSemana(sumarDias(lunes, 7)));
    }
  }
  return { porDia, falta };
}

/** Convierte los bloques de un día en actividades que se pueden marcar. */
export function bloquesDe(datos, reparto, dia) {
  return (reparto.porDia.get(dia) ?? []).map(({ objetivoId, minutos }) => ({
    clave: `objetivo:${objetivoId}`,
    modulo: "vision",
    objetivoId,
    titulo: datos.objetivos.find((objetivo) => objetivo.id === objetivoId).titulo,
    minutos,
    hecha: false,
  }));
}

/**
 * Pone al día las actividades guardadas de `hoy` según la configuración y el reparto.
 * Lo que ya está hecho no cambia. Los demás días quedan como estaban, así que cambiar
 * la configuración no altera el pasado. Devuelve si ha habido cambios.
 */
export function ponerAlDia(datos, hoy) {
  const antes = datos.actividades[hoy] ?? [];
  const bloques = conservarHechas(antes.filter(esBloque), bloquesDe(datos, repartir(datos, hoy), hoy));
  const despues = [...bloques, ...otrasDeHoy(datos, hoy)];
  if (JSON.stringify(antes) === JSON.stringify(despues)) return false;
  datos.actividades[hoy] = despues;
  return true;
}
