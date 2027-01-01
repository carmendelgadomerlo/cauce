// Láminas: pinturas de dominio público, por temas, que son el fondo de las frases de «Mi tablero».
// Antes se podían poner sueltas, y las que haya se siguen viendo. `id` es lo que se guarda en la pieza; `nombre` dice qué se ve. Los créditos están en assets/laminas/CREDITOS.md;
// las que empiezan por «cuadro» son los de las cabeceras y tienen los suyos en assets/cuadros/.
const cuadro = (mes, tema, nombre) => ({ id: `cuadro-${mes}`, ruta: `assets/cuadros/${mes}-800.jpg`, tema, nombre });
const lamina = (archivo, tema, nombre, titulo, autor, anio, enlace) =>
  ({ id: `lamina-${archivo}`, ruta: `assets/laminas/${archivo}.jpg`, tema, nombre, credito: { titulo, autor, anio, enlace } });

export const TEMAS_LAMINA = [
  "Casa", "Naturaleza", "Mar", "Viajes", "Familia", "Amistad", "Estudio", "Trabajo", "Dinero", "Salud", "Deporte", "Lectura", "Descanso", "Creatividad",
];
export const LAMINAS = [
  cuadro("04", "Casa", "Una casa con jardín"),
  cuadro("05", "Naturaleza", "Lirios en flor"),
  cuadro("06", "Naturaleza", "Un campo de amapolas"),
  cuadro("03", "Naturaleza", "Un río entre rocas"),
  cuadro("08", "Mar", "Barcas en la playa"),
  cuadro("02", "Viajes", "Un pueblo nevado de Noruega"),
  cuadro("11", "Viajes", "Londres entre la niebla"),
  cuadro("09", "Trabajo", "La cosecha al final del verano"),
  cuadro("07", "Descanso", "Un estanque con nenúfares"),
  cuadro("10", "Descanso", "El río al amanecer"),
  lamina("casa-1", "Casa", "Un árbol en el jardín", "Garden View", "Henri Stanislas Rouart", "c. 1880", "https://www.artic.edu/artworks/72342"),
  lamina("casa-2", "Casa", "Una escalera entre árboles", "Steps in a Garden", "William Henry Millais", "1860", "https://www.clevelandart.org/art/2013.240"),
  lamina("naturaleza-1", "Naturaleza", "Un bosque en otoño", "Autumn Forest", "Dwight Blaney", "1924", "https://www.clevelandart.org/art/1953.657"),
  lamina("naturaleza-2", "Naturaleza", "Un ramo de flores silvestres", "Still Life with Wild Flowers", "Léon Bonvin", "1864", "https://www.clevelandart.org/art/1980.235"),
  lamina("mar-1", "Mar", "Un acantilado frente al mar", "Cormorant Cliff, Jamestown, Rhode Island", "William Trost Richards", "1877", "https://www.clevelandart.org/art/1969.125"),
  lamina("mar-2", "Mar", "La playa al atardecer", "Beach Scene at Sunset", "James Hamilton", "c. 1865–1870", "https://www.clevelandart.org/art/2011.134"),
  lamina("viajes-1", "Viajes", "Un puente de Venecia", "A Bridge in Venice", "Maurice Prendergast", "1899", "https://www.clevelandart.org/art/1960.164"),
  lamina("viajes-2", "Viajes", "Montañas camino de Granada", "Descent into the Plain of Granada", "David Roberts", "1834", "https://www.clevelandart.org/art/1940.563"),
  lamina("familia-1", "Familia", "Un día de playa con mucha gente", "Beach, St. Malo", "Maurice Prendergast", "c. 1907", "https://www.clevelandart.org/art/1949.543"),
  lamina("familia-2", "Familia", "Paseo en grupo por la playa", "People on the Beach at Trouville", "Eugène Louis Boudin", "1864", "https://www.artic.edu/artworks/185819"),
  lamina("amistad-1", "Amistad", "Una fiesta en el parque", "May Day, Central Park", "Maurice Prendergast", "1901", "https://www.clevelandart.org/art/1926.17"),
  lamina("amistad-2", "Amistad", "Encuentros en una escalinata", "The Terrace Bridge, Central Park", "Maurice Prendergast", "1901", "https://www.artic.edu/artworks/30928"),
  lamina("estudio-1", "Estudio", "Una universidad desde lo alto", "All Soul's College from the Radcliffe Library", "Augustus Charles Pugin", "1810/20", "https://www.artic.edu/artworks/38994"),
  lamina("estudio-2", "Estudio", "Una biblioteca antigua", "Library of Winchester College", "Frederick MacKenzie", "c. 1816", "https://www.artic.edu/artworks/39011"),
  lamina("trabajo-1", "Trabajo", "Una carretilla en el campo", "Landscape with Wheelbarrow", "Vincent van Gogh", "1883", "https://www.clevelandart.org/art/1958.30"),
  lamina("trabajo-2", "Trabajo", "Un lavadero junto al río", "Les Lavandières (Washerwomen)", "Eugène Cicéri", "1870–1880", "https://www.clevelandart.org/art/2015.454"),
  lamina("dinero-1", "Dinero", "Un mercado en la plaza", "A French Market Scene, possibly Boulogne", "David Cox, the elder", "1829 or 1832", "https://www.artic.edu/artworks/223728"),
  lamina("dinero-2", "Dinero", "La cosecha de trigo", "The Harvesters", "Léon Augustin Lhermitte", "1888–89", "https://www.artic.edu/artworks/111746"),
  lamina("salud-1", "Salud", "Olivos al sol", "Olive Trees, Corfu", "John Singer Sargent", "1909", "https://www.artic.edu/artworks/14792"),
  lamina("salud-2", "Salud", "Un árbol en flor", "Study of a Tree in Bloom", "William Turner", "c. 1835", "https://www.artic.edu/artworks/142537"),
  lamina("deporte-1", "Deporte", "Remando cerca de la costa", "Boy in Boat, Gloucester", "Winslow Homer", "1880/81", "https://www.artic.edu/artworks/16800"),
  lamina("deporte-2", "Deporte", "Recogiendo las velas", "Stowing Sail", "Winslow Homer", "1903", "https://www.artic.edu/artworks/16831"),
  lamina("lectura-1", "Lectura", "Leer sobre la hierba", "Reading", "Berthe Morisot", "1873", "https://www.clevelandart.org/art/1950.89"),
  lamina("lectura-2", "Lectura", "Una mujer con un libro", "Portrait of Woman Reading", "Elizabeth Murray", "1852", "https://www.artic.edu/artworks/115140"),
  lamina("descanso-1", "Descanso", "La hora dorada", "The Golden Hour", "Samuel Palmer", "1865", "https://www.clevelandart.org/art/2009.3"),
  lamina("descanso-2", "Descanso", "Un río al ponerse el sol", "Sunset and Moonrise", "Joseph Mallord William Turner", "c. 1832", "https://www.artic.edu/artworks/29385"),
  lamina("creatividad-1", "Creatividad", "Pintando al aire libre", "An Artist at His Easel", "John Singer Sargent", "1914", "https://www.artic.edu/artworks/15728"),
  lamina("creatividad-2", "Creatividad", "Tocando el piano", "Woman at the Piano", "Pierre-Auguste Renoir", "1875–76", "https://www.artic.edu/artworks/25825"),
];
export const buscarLamina = (id) => LAMINAS.find((una) => una.id === id);
export const esLamina = (id) => Boolean(buscarLamina(id));
