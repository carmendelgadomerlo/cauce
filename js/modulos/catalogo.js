// Todos los módulos de Cauce, en el orden en que se muestran.
// - `fijo`: siempre activo, no se puede apagar.
// - `disponible`: ya está construido. El resto sale como «Próximamente».
// - `coleccion`: la lista que se edita en su pantalla «Configurar».
// - `ruta`: tiene su propia pantalla, donde se añade y se edita todo.
// - `configurable`: tiene pantalla «Configurar», pero no es una lista.
export const MODULOS = [
  { id: "plan", nombre: "Plan diario", descripcion: "Tareas con tick y horas totales.", fijo: true, disponible: true, coleccion: "tareas" },
  { id: "vision", nombre: "Tablero de visión", descripcion: "Tus objetivos del mes, del semestre y del año.", disponible: true, coleccion: "objetivos" },
  { id: "energia", nombre: "Energía", descripcion: "Cómo te sientes cada día, del 1 al 5.", disponible: true },
  { id: "deporte", nombre: "Deporte", descripcion: "Tipo, días de la semana y duración.", disponible: true, coleccion: "deporte" },
  { id: "agua", nombre: "Agua", descripcion: "Los vasos que tú elijas.", disponible: true, configurable: true },
  { id: "suplementos", nombre: "Suplementos", descripcion: "Los que añadas, con su momento del día.", disponible: true, coleccion: "suplementos" },
  { id: "skincare", nombre: "Skincare", descripcion: "Rutinas de mañana y de noche.", disponible: true, coleccion: "skincare" },
  { id: "proyectos", nombre: "Proyectos", descripcion: "Ideas, siguiente paso y horas.", disponible: true, coleccion: "proyectos" },
  { id: "libros", nombre: "Libros", descripcion: "Pendientes, leyendo y leídos.", disponible: true, coleccion: "libros" },
  { id: "guardados", nombre: "Guardados", descripcion: "Enlaces de sitios y planes." },
  { id: "calendario", nombre: "Calendario", descripcion: "Tus citas del mes.", disponible: true, ruta: "#/calendario" },
  { id: "patrimonio", nombre: "Patrimonio", descripcion: "Saldos apuntados a mano y su evolución." },
  { id: "compra", nombre: "Lista de la compra", descripcion: "Lo que hay, se acaba o falta." },
  { id: "articulacion", nombre: "Articulación verbal", descripcion: "Ejercicios para hablar con más claridad." },
  { id: "estadisticas", nombre: "Estadísticas", descripcion: "Tus horas por semana, mes y año.", disponible: true },
  { id: "astrologia", nombre: "Astrología", descripcion: "Fase de la luna y frase del día, por entretenimiento." },
];

export const buscarModulo = (id) => MODULOS.find((modulo) => modulo.id === id);
