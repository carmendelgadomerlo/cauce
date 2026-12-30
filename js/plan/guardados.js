// Guardados: sitios, que pegan con una estación, y planes, que tienen fecha. Sin DOM ni red.
import { sumarDias } from "./fechas.js";

const DIAS_DE_PLANES = 7;
const SITIOS_A_LA_VISTA = 3;

/** Estación de un día, por meses completos: el invierno es diciembre, enero y febrero. */
export const estacionDe = (hoy) => ["invierno", "primavera", "verano", "otono"][Math.floor((Number(hoy.slice(5, 7)) % 12) / 3)];

/** Un plan pasado se archiva solo; un sitio, al marcarlo como visitado. */
export const estaArchivado = ({ tipo, fecha, visitado }, hoy) => (tipo === "plan" ? fecha < hoy : Boolean(visitado));

const porFecha = (uno, otro) => uno.fecha.localeCompare(otro.fecha);

/** Planes de los próximos siete días y algunos sitios de esta estación. */
export function sugerirGuardados(guardados, hoy) {
  const vivos = guardados.filter((guardado) => !estaArchivado(guardado, hoy));
  const estacion = estacionDe(hoy);
  return {
    planes: vivos.filter(({ tipo, fecha }) => tipo === "plan" && fecha <= sumarDias(hoy, DIAS_DE_PLANES)).sort(porFecha),
    sitios: vivos.filter(({ tipo, estaciones }) => tipo === "sitio" && (!estaciones.length || estaciones.includes(estacion))).slice(0, SITIOS_A_LA_VISTA),
  };
}

/** Para su pantalla: planes por fecha, sitios y archivados. */
export function separarGuardados(guardados, hoy) {
  const vivos = guardados.filter((guardado) => !estaArchivado(guardado, hoy));
  return {
    planes: vivos.filter(({ tipo }) => tipo === "plan").sort(porFecha),
    sitios: vivos.filter(({ tipo }) => tipo === "sitio"),
    archivados: guardados.filter((guardado) => estaArchivado(guardado, hoy)),
  };
}
