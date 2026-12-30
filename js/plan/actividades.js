// Lo que ponen los módulos en cada día. Cada actividad es
//   { clave, modulo, titulo, minutos, hecha } y, si es un bloque de un objetivo, objetivoId.
import { COLECCIONES } from "../modulos/colecciones.js";
import { diaSemana } from "./fechas.js";

const estaActivo = (datos, modulo) => datos.preferencias.modulos.includes(modulo);

/** Lo que los módulos activos ponen en un día: deporte y lectura. */
export function actividadesPrevistas(datos, clave) {
  const actividades = [];
  if (estaActivo(datos, "deporte")) {
    for (const deporte of datos.deporte) {
      if (!deporte.dias.includes(diaSemana(clave))) continue;
      actividades.push({
        clave: `deporte:${deporte.id}`,
        modulo: "deporte",
        titulo: COLECCIONES.deporte.titulo(deporte),
        minutos: deporte.minutos,
        hecha: false,
      });
    }
  }
  if (estaActivo(datos, "libros")) {
    for (const libro of datos.libros) {
      if (libro.estado !== "leyendo" || (!libro.paginas && !libro.minutos)) continue;
      const cuanto = libro.paginas ? `${libro.paginas} ${libro.paginas === 1 ? "página" : "páginas"} de ` : "";
      actividades.push({
        clave: `libros:${libro.id}`,
        modulo: "libros",
        titulo: `Leer ${cuanto}«${libro.titulo}»`,
        minutos: libro.minutos,
        hecha: false,
      });
    }
  }
  return actividades;
}

/** Lista nueva de un día, en la que lo ya marcado se queda como estaba. */
export function conservarHechas(antes, previstas) {
  const hechas = antes.filter((actividad) => actividad.hecha);
  const nuevas = previstas.map((prevista) => hechas.find((hecha) => hecha.clave === prevista.clave) ?? prevista);
  return [...nuevas, ...hechas.filter((hecha) => !nuevas.includes(hecha))];
}

/** Actividades de un día que pertenecen a módulos activos. */
export function actividadesDe(datos, clave) {
  return (datos.actividades[clave] ?? []).filter((actividad) => estaActivo(datos, actividad.modulo));
}
