// Aligerar hoy: pasa a otros días lo que requiere concentración y está sin hacer.
// Solo cuando se pide, y nunca si un objetivo dejaría de llegar a tiempo.
// `datos.aligerado` = { dia, minutos, objetivos: [{ id, minutos }], visto }: los minutos que hoy
// quedan libres a propósito y los objetivos que hoy no ponen bloque.
import { cambiosVigentes, deshacerCambios, empeora, moverTareas } from "./recolocacion.js";
import { crearAligerado, repartir } from "./reparto.js";
import { sumarDias } from "./fechas.js";

const estadoDe = (datos, hoy) => (datos.aligerado.dia === hoy ? datos.aligerado : { ...crearAligerado(), dia: hoy });

/** Lo exigente de hoy sin hacer: tareas sueltas y bloques de objetivos. */
function exigentesDe(datos, hoy) {
  const exigentes = new Set(datos.objetivos.filter((objetivo) => objetivo.exigente).map((objetivo) => objetivo.id));
  return {
    tareas: datos.tareas.filter((tarea) => tarea.fecha === hoy && !tarea.hecha && tarea.exigente),
    bloques: (repartir(datos, hoy).porDia.get(hoy) ?? []).filter((bloque) => exigentes.has(bloque.objetivoId)),
  };
}

/** Devuelve los datos con el día aligerado, o null si no se puede mover nada. No cambia los originales. */
export function aligerar(datos, hoy, crearId) {
  const antes = repartir(datos, hoy);
  const { tareas, bloques } = exigentesDe(datos, hoy);
  let actual = datos;
  const probar = (nuevos) => {
    if (!empeora(antes, repartir(nuevos, hoy))) actual = nuevos;
  };

  for (const tarea of tareas) {
    const nuevos = { ...actual, recolocacion: { ...actual.recolocacion, cambios: [...actual.recolocacion.cambios] } };
    if (!moverTareas(nuevos, [tarea], hoy, crearId, { desde: sumarDias(hoy, 1), motivo: "energia" })) continue;
    const estado = estadoDe(actual, hoy);
    probar({ ...nuevos, aligerado: { ...estado, minutos: estado.minutos + tarea.minutos, visto: false } });
  }
  for (const { objetivoId: id, minutos } of bloques) {
    const estado = estadoDe(actual, hoy);
    probar({
      ...actual,
      aligerado: {
        ...estado,
        minutos: estado.minutos + minutos,
        objetivos: [...estado.objetivos, { id, minutos }],
        visto: false,
      },
    });
  }
  return actual === datos ? null : actual;
}

/** "si" si se puede aligerar, "no" si lo exigente no se puede mover y null si no hay nada exigente. */
export function puedeAligerar(datos, hoy) {
  const { tareas, bloques } = exigentesDe(datos, hoy);
  if (tareas.length + bloques.length === 0) return null;
  let numero = 0;
  return aligerar(datos, hoy, () => `prueba-${(numero += 1)}`) ? "si" : "no";
}

export function deshacerAligerar(datos) {
  deshacerCambios(datos, "energia");
  datos.aligerado = crearAligerado();
}

/** Qué se ha pasado hoy a otros días, para el aviso. Null si no hay nada que avisar. */
export function resumirAligerado(datos, hoy) {
  const { dia, objetivos, visto } = datos.aligerado;
  if (dia !== hoy || visto) return null;
  const cambios = cambiosVigentes(datos, "energia");
  const conTitulo = objetivos.flatMap(({ id, minutos }) => {
    const objetivo = datos.objetivos.find((uno) => uno.id === id);
    return objetivo ? [{ titulo: objetivo.titulo, minutos }] : [];
  });
  return cambios.length + conTitulo.length ? { cambios, objetivos: conTitulo } : null;
}
