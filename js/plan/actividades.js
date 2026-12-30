// Lo que ponen los módulos en cada día. Cada actividad es
//   { clave, modulo, titulo, minutos, hecha } y, si es un bloque de un objetivo, objetivoId.
// La lectura lleva también `paginas`. Lo apuntado desde Inicio está en js/plan/apuntes.js.
import { COLECCIONES } from "../modulos/colecciones.js";
import { estaEmpezada } from "./duracion.js";
import { diaSemana, sumarDias } from "./fechas.js";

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
      // Los libros se cuentan por páginas: no ocupan horas. Al final se piden solo las que quedan.
      const quedan = libro.paginasTotales ? libro.paginasTotales - libro.paginaActual : Infinity;
      const paginas = Math.min(libro.paginas, quedan);
      if (libro.estado !== "leyendo" || paginas <= 0) continue;
      actividades.push({
        clave: `libros:${libro.id}`,
        modulo: "libros",
        titulo: `Leer ${paginas} ${paginas === 1 ? "página" : "páginas"} de «${libro.titulo}»`,
        minutos: 0,
        paginas,
        hecha: false,
      });
    }
  }
  return actividades;
}

/** Lista nueva de un día, en la que lo hecho o empezado se queda como estaba. */
export function conservarHechas(antes, previstas) {
  const hechas = antes.filter(estaEmpezada);
  const nuevas = previstas.map((prevista) => hechas.find((hecha) => hecha.clave === prevista.clave) ?? prevista);
  return [...nuevas, ...hechas.filter((hecha) => !nuevas.includes(hecha))];
}

/** Lo próximo de deporte después de `hoy`: { fecha, titulo, tipo }. Null si no hay nada configurado. */
export function proximoDeporte({ deporte }, hoy) {
  for (let dias = 1; dias <= 7; dias += 1) {
    const fecha = sumarDias(hoy, dias);
    const toca = deporte.find((uno) => uno.dias.includes(diaSemana(fecha)));
    if (toca) return { fecha, titulo: COLECCIONES.deporte.titulo(toca), tipo: toca.tipo };
  }
  return null;
}

/** Actividades de un día que pertenecen a módulos activos. */
export function actividadesDe(datos, clave) {
  return (datos.actividades[clave] ?? []).filter((actividad) => estaActivo(datos, actividad.modulo));
}
