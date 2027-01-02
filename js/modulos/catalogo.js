// Todos los módulos de Cauce, en el orden en que se muestran.
// - `fijo`: siempre activo, no se puede apagar.
// - `disponible`: ya está construido. El resto sale como «Próximamente».
// - `coleccion`: la lista que se edita en su apartado.
// - `ruta`: tiene su propia pantalla. El resto usa la común, `#/modulo/agua`.
// - `configurable`: se configura, pero no es una lista.
// - `tarjeta`: se usa en Inicio, en una de las ZONAS.
export const MODULOS = [
  { id: "plan", nombre: "Plan diario", descripcion: "Tareas con tick y horas totales.", fijo: true, disponible: true, coleccion: "tareas" },
  { id: "vision", nombre: "Visión", descripcion: "Tu tablero, tu montaña y tus objetivos.", disponible: true, coleccion: "objetivos", ruta: "#/vision" },
  { id: "energia", nombre: "Energía", descripcion: "Cómo te sientes cada día, del 1 al 5.", disponible: true, tarjeta: true },
  { id: "deporte", nombre: "Deporte", descripcion: "Tipo, días de la semana y duración.", disponible: true, coleccion: "deporte", tarjeta: true },
  { id: "agua", nombre: "Agua", descripcion: "Los vasos que tú elijas.", disponible: true, configurable: true, tarjeta: true },
  { id: "suplementos", nombre: "Suplementos", descripcion: "Los que añadas, con sus tomas.", disponible: true, coleccion: "suplementos", tarjeta: true },
  { id: "skincare", nombre: "Skincare", descripcion: "Rutinas de mañana y de noche.", disponible: true, coleccion: "skincare", tarjeta: true },
  { id: "proyectos", nombre: "Proyectos", descripcion: "Ideas y su siguiente paso.", disponible: true, coleccion: "proyectos", tarjeta: true },
  { id: "libros", nombre: "Libros", descripcion: "Pendientes, leyendo y leídos.", disponible: true, coleccion: "libros", ruta: "#/libros", tarjeta: true },
  { id: "renovaciones", nombre: "Recordatorios", descripcion: "Lo que caduca, se repite o no quieres olvidar.", disponible: true, coleccion: "renovaciones", ruta: "#/recordatorios" },
  { id: "dias", nombre: "Tus días", descripcion: "Cada día se colorea solo con lo que has hecho.", disponible: true },
  { id: "guardados", nombre: "Guardados", descripcion: "Enlaces de sitios y planes.", disponible: true, coleccion: "guardados", ruta: "#/guardados" },
  { id: "calendario", nombre: "Calendario", descripcion: "Tus citas del mes.", disponible: true, ruta: "#/calendario" },
  { id: "dinero", nombre: "Mi dinero", descripcion: "Cuánto tienes en total, con saldos que apuntas a mano.", disponible: true, ruta: "#/dinero", tarjeta: true },
  { id: "compra", nombre: "Lista de la compra", descripcion: "Lo que hay, se acaba o falta.", disponible: true, coleccion: "compra", ruta: "#/compra", tarjeta: true },
  { id: "articulacion", nombre: "Articulación verbal", descripcion: "Ejercicios para hablar con más claridad." },
  { id: "estadisticas", nombre: "Estadísticas", descripcion: "Tus horas por semana, mes y año.", disponible: true, ruta: "#/estadisticas" },
];

/** Dónde sale cada uno en Inicio, en el orden de partida. La persona los ordena dentro de su zona. */
export const ZONAS = [
  { id: "hoy", nombre: "En «Hoy»", modulos: ["deporte", "suplementos"] },
  { id: "lado", nombre: "Al lado de «Hoy»", modulos: ["energia", "agua"] },
  { id: "debajo", nombre: "Debajo", modulos: ["libros", "skincare", "proyectos", "compra", "dinero"] },
];
/** De una lista de tarjetas, las de una zona, en su orden. */
export const enZona = (tarjetas, zona) => tarjetas.filter((id) => ZONAS.find((una) => una.id === zona).modulos.includes(id));

export const buscarModulo = (id) => MODULOS.find((modulo) => modulo.id === id);

/** Apartado de un módulo: donde se usa y se configura. */
export const rutaDe = ({ id, ruta }) => ruta ?? `#/modulo/${id}`;
