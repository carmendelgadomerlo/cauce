// Reponer suplementos: cuándo se acaba el bote y el recordatorio de compra. Sin DOM ni red.
// `quedan` cuenta tomas. `avisado` recuerda que ya se creó el recordatorio de este bote, para no
// repetirlo aunque se borre o se marque como hecho.
import { diaSemana, sumarDias } from "./fechas.js";
import { conDias, diasHasta } from "./renovaciones.js";

const DIAS_QUE_SE_MIRAN = 60; // De sobra para la mayor antelación.

/** Primer día en que faltará alguna toma, o null si queda para rato. `hechasHoy`: tomas ya marcadas. */
export function diaSinTomas({ quedan, dias, tomas }, hoy, hechasHoy = 0) {
  let resto = quedan;
  for (let pasados = 0; pasados < DIAS_QUE_SE_MIRAN; pasados += 1) {
    const dia = sumarDias(hoy, pasados);
    if (!dias.includes(diaSemana(dia))) continue;
    resto -= pasados === 0 ? Math.max(0, tomas.length - hechasHoy) : tomas.length;
    if (resto < 0) return dia;
  }
  return null;
}

/** Crea el recordatorio cuando toca y lo quita si se vuelve a tener de sobra. Devuelve si ha cambiado algo. */
export function ponerReposicionAlDia(datos, hoy, crearId) {
  if (!datos.preferencias.modulos.includes("suplementos")) return false;
  let hayCambios = false;
  for (const suplemento of datos.suplementos.filter(({ reponer }) => reponer)) {
    const hechasHoy = (datos.rutinas[hoy] ?? []).filter(({ clave, hora }) => hora && clave.startsWith(`suplementos:${suplemento.id}:`)).length;
    const dia = diaSinTomas(suplemento, hoy, hechasHoy);
    const toca = dia !== null && diasHasta(dia, hoy) <= Number(suplemento.antelacion);
    if (toca === Boolean(suplemento.avisado)) continue;
    hayCambios = true;
    const pendiente = datos.renovaciones.find((una) => una.suplementoId === suplemento.id && !una.hecha);
    if (toca) {
      suplemento.avisado = true;
      if (!pendiente) datos.renovaciones.push(crearAviso(suplemento, dia, crearId()));
    } else {
      delete suplemento.avisado;
      // Lo creó la app y ya no hace falta.
      if (pendiente) datos.renovaciones = datos.renovaciones.filter((una) => una !== pendiente);
    }
  }
  return hayCambios;
}

const crearAviso = ({ id, nombre, antelacion }, fecha, idNuevo) => ({
  id: idNuevo,
  ...conDias({
    nombre: `Comprar ${nombre}`.slice(0, 120),
    categoria: "comprar",
    fecha,
    fin: null,
    repeticion: "no",
    anios: 0,
    avisos: [Number(antelacion)].filter((dias) => dias >= 7),
    importe: 0,
    nota: "",
  }),
  hecha: false,
  historial: [],
  suplementoId: id,
});
