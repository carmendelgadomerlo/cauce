// Láminas de «Mi tablero»: pinturas de dominio público incluidas en la app, por temas.
// `id` es lo que se guarda en la pieza; `nombre` dice qué se ve. Los créditos están en assets/cuadros/CREDITOS.md.
// De momento son los cuadros de las cabeceras. Un tema sin láminas no sale.
const lamina = (id, tema, nombre) => ({ id, tema, nombre });

export const TEMAS_LAMINA = [
  "Casa", "Naturaleza", "Mar", "Viajes", "Familia", "Amistad", "Estudio", "Trabajo", "Dinero", "Salud", "Deporte", "Lectura", "Descanso", "Creatividad",
];
export const LAMINAS = [
  lamina("cuadro-04", "Casa", "Una casa con jardín"),
  lamina("cuadro-05", "Naturaleza", "Lirios en flor"),
  lamina("cuadro-06", "Naturaleza", "Un campo de amapolas"),
  lamina("cuadro-03", "Naturaleza", "Un río entre rocas"),
  lamina("cuadro-08", "Mar", "Barcas en la playa"),
  lamina("cuadro-02", "Viajes", "Un pueblo nevado de Noruega"),
  lamina("cuadro-11", "Viajes", "Londres entre la niebla"),
  lamina("cuadro-09", "Trabajo", "La cosecha al final del verano"),
  lamina("cuadro-07", "Descanso", "Un estanque con nenúfares"),
  lamina("cuadro-10", "Descanso", "El río al amanecer"),
];
export const esLamina = (id) => LAMINAS.some((una) => una.id === id);
