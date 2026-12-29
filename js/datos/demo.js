// Almacén de demostración. Todos los datos son inventados y nada se guarda.

function dentroDe(dias) {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  return fecha;
}

function crearDia() {
  return {
    aviso: { minutos: 120, asunto: "estudio", fecha: dentroDe(2) },
    energia: null,
    tareas: [
      { id: "1", titulo: "Repasar el tema 4", minutos: 90, tipo: "movible", hecha: true },
      { id: "2", titulo: "Editar las fotos del mercado", minutos: 60, tipo: "movible", hecha: false },
      { id: "3", titulo: "Caminar por el parque", minutos: 45, tipo: "movible", hecha: false },
      { id: "4", titulo: "Leer 20 páginas", minutos: 30, tipo: "movible", hecha: false },
      { id: "5", titulo: "Skincare de mañana", minutos: 15, tipo: "rutina", hecha: true },
      { id: "6", titulo: "Beber 6 vasos de agua", minutos: 0, tipo: "rutina", hecha: false },
      { id: "7", titulo: "Skincare de noche", minutos: 15, tipo: "rutina", hecha: false },
    ],
  };
}

// `minutos` es el total del objetivo y `hechos`, lo que ya se ha avanzado.
// `semana` son las horas de la semana actual.
function crearObjetivos() {
  return [
    {
      id: "novelas",
      titulo: "Leer tres novelas",
      periodo: "mensual",
      fechaLimite: dentroDe(21),
      minutos: 1080,
      hechos: 630,
      prioridad: "baja",
      semana: { minutos: 210, hechos: 120 },
      proximas: [
        { titulo: "Leer 20 páginas", minutos: 30, fecha: dentroDe(1) },
        { titulo: "Leer 40 páginas", minutos: 60, fecha: dentroDe(3) },
      ],
    },
    {
      id: "ingles",
      titulo: "Aprobar el examen de inglés",
      periodo: "semestral",
      fechaLimite: dentroDe(70),
      minutos: 3600,
      hechos: 1320,
      prioridad: "alta",
      semana: { minutos: 360, hechos: 210 },
      proximas: [
        { titulo: "Repasar el tema 5", minutos: 90, fecha: dentroDe(1) },
        { titulo: "Practicar la escucha", minutos: 120, fecha: dentroDe(2) },
        { titulo: "Hacer un examen de prueba", minutos: 150, fecha: dentroDe(4) },
      ],
    },
    {
      id: "fotos",
      titulo: "Preparar una exposición de fotos del barrio",
      periodo: "anual",
      fechaLimite: dentroDe(200),
      minutos: 2400,
      hechos: 540,
      prioridad: "media",
      semana: { minutos: 180, hechos: 60 },
      proximas: [
        { titulo: "Elegir las diez mejores fotos", minutos: 60, fecha: dentroDe(2) },
        { titulo: "Pedir precio a la imprenta", minutos: 30, fecha: dentroDe(5) },
      ],
    },
  ];
}

/**
 * Crea el almacén. `estado` sirve para ver cada estado de las pantallas:
 * "vacia", "cargando" o "error". Con cualquier otro valor devuelve los datos completos.
 */
export function crearAlmacenDemo(estado) {
  const vacia = estado === "vacia";
  // Se crean una sola vez: lo que se marca dura mientras no se recargue la página.
  const dia = vacia ? { aviso: null, energia: null, tareas: [] } : crearDia();
  const objetivos = vacia ? [] : crearObjetivos();
  const yaHanFallado = new Set();

  async function responder(consulta, datos) {
    if (estado === "cargando") return new Promise(() => {});
    // Cada consulta falla solo la primera vez, para poder probar «Reintentar».
    if (estado === "error" && !yaHanFallado.has(consulta)) {
      yaHanFallado.add(consulta);
      throw new Error("Fallo de prueba");
    }
    return datos;
  }

  return {
    cargarDia: () => responder("dia", dia),
    cargarObjetivos: () => responder("objetivos", objetivos),
    cargarObjetivo: (id) =>
      responder("objetivo", objetivos.find((objetivo) => objetivo.id === id) ?? null),
    cargarSemana: () =>
      responder("semana", {
        objetivos: objetivos.map(({ id, titulo, semana }) => ({ id, titulo, ...semana })),
        sinObjetivo: vacia ? { minutos: 0, hechos: 0 } : { minutos: 240, hechos: 90 },
      }),
  };
}
