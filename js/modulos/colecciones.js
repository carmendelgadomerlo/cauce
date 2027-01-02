// Qué se puede guardar en cada lista y con qué reglas.
// De aquí salen los formularios, los textos de cada fila y la validación del almacén.
import { DEUDA, esCentimos, SALDO_MAXIMO } from "../plan/dinero.js";
import { formatearDuracion } from "../plan/duracion.js";
import { esClave, esHora } from "../plan/fechas.js";

export const DIAS = [
  { id: 1, nombre: "Lunes", corto: "Lun" },
  { id: 2, nombre: "Martes", corto: "Mar" },
  { id: 3, nombre: "Miércoles", corto: "Mié" },
  { id: 4, nombre: "Jueves", corto: "Jue" },
  { id: 5, nombre: "Viernes", corto: "Vie" },
  { id: 6, nombre: "Sábado", corto: "Sáb" },
  { id: 7, nombre: "Domingo", corto: "Dom" },
];

/** Con lo que empieza algo nuevo que suele tocar a diario. */
const TODOS_LOS_DIAS = DIAS.map(({ id }) => id);

const opcion = (id, nombre) => ({ id, nombre });
const nombreDe = (opciones, id) => opciones.find((una) => una.id === id)?.nombre ?? "";
export const unir = (...partes) => partes.filter(Boolean).join(" · ");

const textoDias = (dias) =>
  dias.length === DIAS.length ? "Todos los días" : dias.map((dia) => DIAS[dia - 1].corto).join(", ");

const PERIODOS = [opcion("mensual", "Mensual"), opcion("semestral", "Semestral"), opcion("anual", "Anual")];
const PRIORIDADES = [opcion("alta", "Alta"), opcion("media", "Media"), opcion("baja", "Baja")];
const DEPORTES = [
  opcion("funcional", "Funcional"),
  opcion("fuerza", "Fuerza"),
  opcion("correr", "Correr"),
  opcion("yoga", "Yoga"),
  opcion("otros", "Otros"),
];
// El dibujo de la tarjeta de Deporte. Es solo una preferencia de dibujo: no se usa para nada más.
export const FIGURAS = [opcion("mujer", "Mujer"), opcion("hombre", "Hombre"), opcion("ninguna", "Sin dibujo")];
export const esFigura = (figura) => FIGURAS.some(({ id }) => id === figura);
const ESTADOS_PROYECTO = [
  opcion("idea", "Idea"),
  opcion("en-marcha", "En marcha"),
  opcion("en-pausa", "En pausa"),
  opcion("terminado", "Terminado"),
];
const TIPOS_CITA = [
  opcion("medico", "Médico"),
  opcion("familia", "Familia"),
  opcion("trabajo", "Trabajo"),
  opcion("otro", "Otro"),
];
export const ESTADOS_LIBRO = [opcion("pendiente", "Pendiente"), opcion("leyendo", "Leyendo"), opcion("leido", "Leído")];

export const CATEGORIAS_RENOVACION = [
  opcion("comprar", "Comprar"),
  opcion("cita", "Pedir cita"),
  opcion("documentos", "Documentos"),
  opcion("coche", "Coche"),
  opcion("seguros", "Seguros"),
  opcion("ninos", "Niños y cole"),
  opcion("facturas", "Facturas"),
  opcion("suscripciones", "Suscripciones"),
  opcion("salud", "Salud"),
  opcion("otros", "Otros"),
];
const REPETICIONES = [
  opcion("no", "No se repite"),
  opcion("1", "Cada mes"),
  opcion("3", "Cada 3 meses"),
  opcion("6", "Cada 6 meses"),
  opcion("12", "Cada 12 meses"),
  opcion("anios", "Cada varios años"),
];
const ESTACIONES = [
  opcion("primavera", "Primavera"),
  opcion("verano", "Verano"),
  opcion("otono", "Otoño"),
  opcion("invierno", "Invierno"),
];
const TIPOS_GUARDADO = [opcion("sitio", "Sitio"), opcion("plan", "Plan")];
export const ESTADOS_COMPRA = [opcion("hay", "Hay"), opcion("acaba", "Se acaba"), opcion("falta", "No hay")];

/** Tipos de cuenta de «Mi dinero», en el orden en que se muestran. */
export const TIPOS_CUENTA = [
  opcion("cuentas", "Cuentas"),
  opcion("inversion", "Inversión"),
  opcion("cripto", "Cripto"),
  opcion("inmobiliario", "Inmobiliario"),
  opcion("efectivo", "Efectivo"),
  opcion("otro", "Otro"),
  opcion(DEUDA, "Deuda"),
];
export const tipoDeCuenta = (id) => nombreDe(TIPOS_CUENTA, id);

/** Qué hacer con una tarea que un día no da tiempo a hacer. Se elige en Ajustes y en cada tarea. */
export const MODOS_TAREA = [
  opcion("partir", "Seguir otro día"),
  opcion("completa", "Solo tareas completas"),
];
/** Desde cuándo sale un recordatorio en Inicio. Sus identificadores son días. */
export const DESDE_CUANDO = [opcion("0", "El mismo día"), ...[3, 7, 15, 30, 60, 90].map((dias) => opcion(String(dias), `${dias} días antes`))];
export const ANTELACION_INICIAL = "7";

/** Momentos del día, en el orden en que se muestran. No son horas: la app no planifica por reloj. */
export const MOMENTOS = [
  opcion("manana", "Por la mañana"),
  opcion("mediodia", "A mediodía"),
  opcion("tarde", "Por la tarde"),
  opcion("noche", "Por la noche"),
  opcion("cualquiera", "En cualquier momento"),
];

const TOMAS_MAXIMAS = 8;

/** Momento del día al que pertenece una hora. */
const momentoDe = (hora) => (hora < "12:00" ? "manana" : hora < "16:00" ? "mediodia" : hora < "20:00" ? "tarde" : "noche");

/** «09:00» o, si la toma no tiene hora, «Por la mañana». */
const textoToma = ({ momento, hora }) => hora ?? nombreDe(MOMENTOS, momento);

/** Tomas en el orden del día. Las que tienen hora van detrás de las que solo dicen el momento. */
export const ordenarTomas = (tomas) => {
  const orden = ({ momento, hora }) => `${MOMENTOS.findIndex(({ id }) => id === momento)} ${hora ?? ""}`;
  return [...tomas].sort((una, otra) => orden(una).localeCompare(orden(otra)));
};

/** Rutinas de skincare. Sus identificadores son también momentos del día. */
export const RUTINAS_SKINCARE = [opcion("manana", "Rutina de mañana"), opcion("noche", "Rutina de noche")];
/** Un paso puede estar en las dos: se configura una vez y tiene un tick en cada una. */
export const LAS_DOS = "ambas";
const CUANDO_SKINCARE = [opcion("manana", "Por la mañana"), opcion("noche", "Por la noche"), opcion(LAS_DOS, "Las dos")];
const FRECUENCIAS = [opcion("diaria", "Todos los días"), opcion("dias", "Días concretos"), opcion("semana", "Veces por semana")];
const VECES_MAXIMAS = 6;

const textoFrecuencia = ({ frecuencia, dias, veces }) =>
  frecuencia === "semana" ? `${veces} ${veces === 1 ? "vez" : "veces"} por semana` : frecuencia === "dias" ? textoDias(dias) : "Todos los días";
/** Con qué se hace un paso: «Gel · Cepillo · Modo suave». */
export const textoMedios = ({ producto, aparato, modo }) => unir(producto, aparato, aparato && modo);

const ANTELACIONES = [3, 7, 15, 30].map((dias) => opcion(String(dias), `${dias} días antes`));

const EXIGENTE = {
  id: "exigente",
  etiqueta: "Requiere concentración",
  tipo: "casilla",
  ayuda: "Sirve para aligerar los días de poca energía.",
};
const textoExigente = ({ exigente }) => (exigente ? EXIGENTE.etiqueta : "");

// `revisar`: comprobación entre varios campos. Devuelve el fallo, o nada si está bien.
// `oculto`, en un campo: cuándo no se muestra en el formulario. Conserva su valor.
// `depende`, en un campo: solo se ve si otro campo tiene ese `valor` o, con `relleno`, si tiene algo.
// `grupos`: campo por el que se separa la lista en su apartado. `enTodos`: valor que va en todos los grupos.
export const COLECCIONES = {
  tareas: {
    singular: "tarea",
    femenino: true,
    campos: [
      { id: "titulo", etiqueta: "Tarea", tipo: "texto", obligatorio: true, maximo: 120 },
      { id: "minutos", etiqueta: "Duración", tipo: "duracion", maximo: 24, ayuda: "Sin duración, no cuenta en tus horas." },
      { id: "fecha", etiqueta: "Día", tipo: "fecha", obligatorio: true },
      { id: "objetivoId", etiqueta: "Objetivo", tipo: "objetivo" },
      {
        id: "modo",
        etiqueta: "Si un día no me da tiempo",
        tipo: "opcion",
        opciones: [opcion("", "Lo que diga Ajustes"), ...MODOS_TAREA],
        inicial: "",
      },
      EXIGENTE,
    ],
    titulo: (tarea) => tarea.titulo,
    detalle: (tarea, formatearFecha) => unir(formatearFecha(tarea.fecha), tarea.minutos ? formatearDuracion(tarea.minutos) : "Sin tiempo", textoExigente(tarea)),
  },
  objetivos: {
    singular: "objetivo",
    campos: [
      { id: "titulo", etiqueta: "Objetivo", tipo: "texto", obligatorio: true, maximo: 120 },
      { id: "periodo", etiqueta: "Periodo", tipo: "opcion", opciones: PERIODOS },
      { id: "fechaLimite", etiqueta: "Fecha límite", tipo: "fecha", obligatorio: true, sinInicial: true },
      {
        id: "minutos",
        etiqueta: "Horas totales",
        tipo: "duracion",
        maximo: 5000,
        ayuda: "Si no las sabes, déjalas vacías y pon horas por semana.",
      },
      {
        id: "minutosSemana",
        etiqueta: "Horas por semana",
        tipo: "duracion",
        maximo: 100,
        ayuda: "Solo si no hay horas totales. Cauce reparte estas horas cada semana.",
      },
      { id: "prioridad", etiqueta: "Prioridad", tipo: "opcion", opciones: PRIORIDADES, inicial: "media" },
      EXIGENTE,
    ],
    titulo: (objetivo) => objetivo.titulo,
    detalle: (objetivo, formatearFecha) =>
      unir(
        `Hasta el ${formatearFecha(objetivo.fechaLimite)}`,
        objetivo.minutos ? formatearDuracion(objetivo.minutos) : "",
        objetivo.minutosSemana ? `${formatearDuracion(objetivo.minutosSemana)} a la semana` : "",
      ),
    revisar: (objetivo) =>
      objetivo.minutos && objetivo.minutosSemana ? "Pon horas totales u horas por semana, pero no las dos." : "",
  },
  deporte: {
    singular: "actividad",
    femenino: true,
    campos: [
      { id: "tipo", etiqueta: "Tipo", tipo: "opcion", opciones: DEPORTES },
      { id: "nota", etiqueta: "Detalle", tipo: "texto", maximo: 80 },
      { id: "dias", etiqueta: "Días", tipo: "dias", obligatorio: true },
      { id: "minutos", etiqueta: "Duración", tipo: "duracion", obligatorio: true, maximo: 24 },
    ],
    titulo: (actividad) => unir(nombreDe(DEPORTES, actividad.tipo), actividad.nota),
    detalle: (actividad) =>
      unir(textoDias(actividad.dias), formatearDuracion(actividad.minutos)),
  },
  suplementos: {
    singular: "suplemento",
    nota: "Apunta solo los tuyos: Cauce no recomienda suplementos ni dosis.",
    campos: [
      { id: "nombre", etiqueta: "Suplemento", tipo: "texto", obligatorio: true, maximo: 80 },
      { id: "dias", etiqueta: "Días", tipo: "dias", obligatorio: true, inicial: TODOS_LOS_DIAS },
      { id: "tomas", etiqueta: "Tomas al día", tipo: "tomas", obligatorio: true },
      { id: "nota", etiqueta: "Nota", tipo: "texto", maximo: 200 },
      {
        id: "reponer",
        etiqueta: "Recordarme comprar más",
        tipo: "casilla",
        ayuda: "Cada tick resta una toma del bote. Cuando queden pocas, Cauce crea un recordatorio.",
      },
      { id: "quedan", etiqueta: "Tomas que quedan en el bote", tipo: "entero", maximo: 5000, sinMarca: true, depende: { campo: "reponer", valor: true } },
      { id: "antelacion", etiqueta: "Con cuánta antelación", tipo: "opcion", opciones: ANTELACIONES, inicial: "7", depende: { campo: "reponer", valor: true } },
    ],
    titulo: (suplemento) => suplemento.nombre,
    detalle: (suplemento) =>
      unir(
        ordenarTomas(suplemento.tomas).map(textoToma).join(", "),
        textoDias(suplemento.dias),
        suplemento.nota,
        suplemento.reponer ? `Quedan ${suplemento.quedan} ${suplemento.quedan === 1 ? "toma" : "tomas"}` : "",
      ),
  },
  skincare: {
    singular: "paso",
    nota: "Apunta solo lo tuyo: Cauce no recomienda productos, frecuencias ni combinaciones.",
    grupos: { campo: "momento", opciones: RUTINAS_SKINCARE, enTodos: LAS_DOS },
    campos: [
      { id: "nombre", etiqueta: "Qué hago", tipo: "texto", obligatorio: true, maximo: 80, ayuda: "Por ejemplo: limpieza, mascarilla, luz." },
      { id: "producto", etiqueta: "Producto", tipo: "texto", maximo: 120, ayuda: "Crema, sérum, gel conductor…" },
      { id: "aparato", etiqueta: "Aparato", tipo: "texto", maximo: 120 },
      { id: "modo", etiqueta: "Modo o color", tipo: "texto", maximo: 80, depende: { campo: "aparato", relleno: true } },
      { id: "momento", etiqueta: "Cuándo", tipo: "opcion", opciones: CUANDO_SKINCARE },
      { id: "frecuencia", etiqueta: "Con qué frecuencia", tipo: "opcion", opciones: FRECUENCIAS, inicial: "diaria" },
      { id: "dias", etiqueta: "Días", tipo: "dias", sinMarca: true, inicial: TODOS_LOS_DIAS, depende: { campo: "frecuencia", valor: "dias" } },
      {
        id: "veces",
        etiqueta: "Cuántas veces por semana",
        tipo: "entero",
        maximo: VECES_MAXIMAS,
        sinMarca: true,
        ayuda: `Del 1 al ${VECES_MAXIMAS}. Eliges el día sobre la marcha, y el lunes se empieza de nuevo.`,
        depende: { campo: "frecuencia", valor: "semana" },
      },
    ],
    revisar: ({ frecuencia, dias, veces }) => {
      if (frecuencia === "dias" && !dias.length) return "Elige al menos un día.";
      return frecuencia === "semana" && !veces ? `Pon cuántas veces por semana, del 1 al ${VECES_MAXIMAS}.` : "";
    },
    titulo: (paso) => paso.nombre,
    detalle: (paso) => unir(textoMedios(paso), textoFrecuencia(paso)),
  },
  proyectos: {
    singular: "proyecto",
    campos: [
      { id: "nombre", etiqueta: "Proyecto", tipo: "texto", obligatorio: true, maximo: 120 },
      { id: "estado", etiqueta: "Estado", tipo: "opcion", opciones: ESTADOS_PROYECTO },
      { id: "siguiente", etiqueta: "Siguiente paso", tipo: "texto", maximo: 120 },
      { id: "minutos", etiqueta: "Horas", tipo: "duracion", maximo: 5000, oculto: (proyecto) => Boolean(proyecto.objetivoId) },
    ],
    titulo: (proyecto) => proyecto.nombre,
    detalle: (proyecto) =>
      unir(
        nombreDe(ESTADOS_PROYECTO, proyecto.estado),
        proyecto.siguiente,
        // Convertido en objetivo, sus horas se ven y se cambian allí.
        proyecto.minutos && !proyecto.objetivoId ? formatearDuracion(proyecto.minutos) : "",
      ),
  },
  citas: {
    singular: "cita",
    femenino: true,
    campos: [
      { id: "titulo", etiqueta: "Cita", tipo: "texto", obligatorio: true, maximo: 120 },
      { id: "fecha", etiqueta: "Día", tipo: "fecha", obligatorio: true },
      { id: "hora", etiqueta: "Hora", tipo: "hora" },
      { id: "tipo", etiqueta: "Tipo", tipo: "opcion", opciones: TIPOS_CITA, inicial: "otro" },
      { id: "nota", etiqueta: "Nota", tipo: "texto", maximo: 200 },
    ],
    titulo: (cita) => cita.titulo,
    detalle: (cita) => unir(cita.hora ?? "Sin hora", nombreDe(TIPOS_CITA, cita.tipo)),
    tipo: (cita) => nombreDe(TIPOS_CITA, cita.tipo),
  },
  libros: {
    singular: "libro",
    campos: [
      { id: "titulo", etiqueta: "Libro", tipo: "texto", obligatorio: true, maximo: 120 },
      { id: "autor", etiqueta: "Autor o autora", tipo: "texto", maximo: 120 },
      { id: "estado", etiqueta: "Estado", tipo: "opcion", opciones: ESTADOS_LIBRO },
      { id: "paginasTotales", etiqueta: "Páginas totales", tipo: "entero", maximo: 20000 },
      { id: "paginaActual", etiqueta: "Página actual", tipo: "entero", maximo: 20000 },
      { id: "paginas", etiqueta: "Páginas al día", tipo: "entero", maximo: 2000 },
    ],
    revisar: ({ paginasTotales, paginaActual }) =>
      paginasTotales && paginaActual > paginasTotales ? "La página actual no puede pasar de las páginas totales." : "",
    titulo: (libro) => libro.titulo,
    detalle: (libro) =>
      unir(
        libro.autor,
        nombreDe(ESTADOS_LIBRO, libro.estado),
        libro.paginas ? `${libro.paginas} páginas al día` : "",
      ),
  },
  renovaciones: {
    singular: "recordatorio",
    campos: [
      { id: "nombre", etiqueta: "Qué es", tipo: "texto", obligatorio: true, maximo: 120 },
      { id: "categoria", etiqueta: "Categoría", tipo: "opcion", opciones: CATEGORIAS_RENOVACION },
      { id: "fecha", etiqueta: "Cuándo", tipo: "fecha", sinInicial: true, ayuda: "Si aún no lo sabes, déjalo vacío." },
      {
        id: "fin",
        etiqueta: "Fin del plazo",
        tipo: "fecha",
        sinInicial: true,
        ayuda: "Solo si es un periodo, como una matrícula. La fecha de arriba es entonces el inicio.",
      },
      { id: "repeticion", etiqueta: "Repetición", tipo: "opcion", opciones: REPETICIONES },
      { id: "anios", etiqueta: "Cada cuántos años", tipo: "entero", maximo: 50, depende: { campo: "repeticion", valor: "anios" } },
      { id: "antelacion", etiqueta: "Que me salga en Inicio", tipo: "opcion", opciones: DESDE_CUANDO, inicial: ANTELACION_INICIAL },
      { id: "importe", etiqueta: "Importe en euros", tipo: "importe", maximo: 1_000_000 },
      {
        id: "nota",
        etiqueta: "Nota",
        tipo: "texto",
        maximo: 200,
        ayuda: "No guardes aquí números de DNI, tarjetas, pólizas ni contraseñas.",
      },
    ],
    titulo: (renovacion) => renovacion.nombre,
    detalle: ({ categoria, repeticion, anios, importe }) =>
      unir(
        nombreDe(CATEGORIAS_RENOVACION, categoria),
        repeticion === "anios" ? `Cada ${anios === 1 ? "año" : `${anios} años`}` : repeticion === "no" ? "" : nombreDe(REPETICIONES, repeticion),
        importe ? formatearImporte(importe) : "",
      ),
    revisar: ({ fecha, fin, repeticion, anios }) => {
      if (fin && !fecha) return "Para poner el fin del plazo hace falta su inicio.";
      if (fin && fin < fecha) return "El fin del plazo no puede ser anterior a su inicio.";
      return repeticion === "anios" && !anios ? "Indica cada cuántos años se repite." : "";
    },
  },
  guardados: {
    singular: "enlace",
    campos: [
      { id: "enlace", etiqueta: "Enlace", tipo: "enlace", maximo: 2000, ayuda: "Pégalo aquí. Cauce solo lo guarda: no lo abre ni lee su contenido." },
      { id: "titulo", etiqueta: "Nombre", tipo: "texto", obligatorio: true, maximo: 120 },
      { id: "tipo", etiqueta: "Qué es", tipo: "opcion", opciones: TIPOS_GUARDADO },
      { id: "zona", etiqueta: "Zona", tipo: "texto", maximo: 120, depende: { campo: "tipo", valor: "sitio" } },
      { id: "estaciones", etiqueta: "Cuándo pega", tipo: "varios", opciones: ESTACIONES, depende: { campo: "tipo", valor: "sitio" } },
      { id: "fecha", etiqueta: "Fecha", tipo: "fecha", sinInicial: true, sinMarca: true, depende: { campo: "tipo", valor: "plan" } },
      { id: "lugar", etiqueta: "Lugar", tipo: "texto", maximo: 120, depende: { campo: "tipo", valor: "plan" } },
    ],
    titulo: (guardado) => guardado.titulo,
    detalle: ({ tipo, zona, estaciones, fecha, lugar }, formatearFecha) =>
      tipo === "plan"
        ? unir(formatearFecha(fecha), lugar)
        : unir(zona, estaciones.length ? estaciones.map((id) => nombreDe(ESTACIONES, id)).join(", ") : "Todo el año"),
    revisar: ({ tipo, fecha }) => (tipo === "plan" && !fecha ? "Un plan necesita una fecha." : ""),
  },
  compra: {
    singular: "producto",
    campos: [
      { id: "nombre", etiqueta: "Producto", tipo: "texto", obligatorio: true, maximo: 80 },
      { id: "estado", etiqueta: "Cuánto queda", tipo: "opcion", opciones: ESTADOS_COMPRA, inicial: "falta" },
    ],
    titulo: (producto) => producto.nombre,
    detalle: (producto) => nombreDe(ESTADOS_COMPRA, producto.estado),
  },
  cuentas: {
    singular: "cuenta",
    femenino: true,
    nota: "No guardes aquí números de cuenta, de tarjeta ni contraseñas.",
    campos: [
      { id: "nombre", etiqueta: "Nombre", tipo: "texto", obligatorio: true, maximo: 80 },
      { id: "tipo", etiqueta: "Tipo", tipo: "opcion", opciones: TIPOS_CUENTA },
      { id: "aportado", etiqueta: "Lo que has puesto", tipo: "euros" }, // Sin los movimientos; ver js/plan/dinero.js.
      { id: "nota", etiqueta: "Nota", tipo: "texto", maximo: 200 },
    ],
    titulo: (cuenta) => cuenta.nombre,
    detalle: (cuenta) => tipoDeCuenta(cuenta.tipo),
  },
  frases: {
    singular: "frase",
    femenino: true,
    campos: [
      { id: "texto", etiqueta: "Frase", tipo: "texto", obligatorio: true, maximo: 200 },
      { id: "autor", etiqueta: "De quién es", tipo: "texto", maximo: 80 },
    ],
    titulo: (frase) => frase.texto,
    detalle: (frase) => frase.autor,
  },
};

const formatoImporte = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
/** Los importes se guardan en céntimos, para no arrastrar decimales: 1250 → «12,50 €». */
export const formatearImporte = (centimos) => formatoImporte.format(centimos / 100);

const esEntero = (valor, maximo) => Number.isInteger(valor) && valor >= 0 && valor <= maximo;

/** Enlace completo, o "" si está vacío. Solo páginas web: nunca `javascript:` ni otros. Null si no vale. */
function limpiarEnlace(valor) {
  const texto = String(valor ?? "").trim();
  if (!texto) return "";
  try {
    const { protocol, hostname, href } = new URL(/^[a-z][a-z\d+.-]*:/i.test(texto) ? texto : `https://${texto}`);
    return ["https:", "http:"].includes(protocol) && hostname.includes(".") ? href : null;
  } catch {
    return null;
  }
}

/** Tomas de un suplemento: { id, momento, hora }. Con hora, el momento sale de ella. */
function limpiarTomas(valor) {
  if (!Array.isArray(valor) || valor.length === 0 || valor.length > TOMAS_MAXIMAS) return null;
  const ids = new Set();
  const tomas = valor.map((toma) => {
    const { id, momento, hora = null } = toma ?? {};
    if (typeof id !== "string" || !/^[\w-]{1,20}$/.test(id) || ids.has(id)) return null;
    ids.add(id);
    if (hora ? !esHora(hora) : !MOMENTOS.some((uno) => uno.id === momento)) return null;
    return { id, momento: hora ? momentoDe(hora) : momento, hora: hora || null };
  });
  return tomas.includes(null) ? null : ordenarTomas(tomas);
}

/** Devuelve el valor de un campo ya limpio, o lanza un error si no es válido. */
function limpiarCampo(campo, valor) {
  const fallo = () => new Error(`Revisa el campo «${campo.etiqueta}».`);
  switch (campo.tipo) {
    case "texto": {
      const texto = String(valor ?? "").trim();
      if (texto.length > campo.maximo || (campo.obligatorio && !texto)) throw fallo();
      return texto;
    }
    case "entero":
      if (!esEntero(valor ?? 0, campo.maximo)) throw fallo();
      return valor ?? 0;
    case "duracion":
      if (!esEntero(valor ?? 0, campo.maximo * 60) || (campo.obligatorio && !valor)) throw fallo();
      return valor ?? 0;
    case "importe":
      if (!esEntero(valor ?? 0, campo.maximo * 100)) throw fallo();
      return valor ?? 0;
    // Céntimos, o null si no se sabe.
    case "euros":
      if (valor !== undefined && valor !== null && !esCentimos(valor, -SALDO_MAXIMO)) throw fallo();
      return valor ?? null;
    case "fecha":
      if (!valor && !campo.obligatorio) return null;
      if (!esClave(valor)) throw fallo();
      return valor;
    case "hora":
      if (valor && !esHora(valor)) throw fallo();
      return valor || null;
    case "opcion": {
      const elegida = valor ?? campo.inicial;
      if (!campo.opciones.some((una) => una.id === elegida)) throw fallo();
      return elegida;
    }
    case "enlace": {
      const enlace = limpiarEnlace(valor);
      if (enlace === null || enlace.length > campo.maximo) throw new Error("El enlace tiene que ser de una página web.");
      return enlace;
    }
    case "tomas": {
      const tomas = limpiarTomas(valor);
      if (!tomas) throw fallo();
      return tomas;
    }
    case "dias": {
      const dias = DIAS.map((dia) => dia.id).filter((id) => valor?.includes(id));
      if (dias.length === 0 && campo.obligatorio) throw fallo();
      return dias;
    }
    case "varios":
      if (valor !== undefined && !Array.isArray(valor)) throw fallo();
      return campo.opciones.map(({ id }) => id).filter((id) => valor?.includes(id));
    case "objetivo":
      return valor || null;
    case "casilla":
      if (typeof (valor ?? false) !== "boolean") throw fallo();
      return valor ?? false;
    default:
      throw new Error(`Tipo de campo desconocido: ${campo.tipo}`);
  }
}

/** Deja solo los campos conocidos de una lista, ya comprobados. */
export function limpiar(coleccion, elemento) {
  const { campos, revisar } = COLECCIONES[coleccion];
  const limpio = Object.fromEntries(campos.map((campo) => [campo.id, limpiarCampo(campo, elemento[campo.id])]));
  const fallo = revisar?.(limpio);
  if (fallo) throw new Error(fallo);
  return limpio;
}
