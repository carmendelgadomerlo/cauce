// Rutinas del día: cosas que tocan o no según el día de la semana y no suman horas.
// Cada día guarda su propia lista, con la hora a la que se marcó cada una:
//   { clave, modulo, titulo, detalle, momento, hora: "09:05" o null }
// Un suplemento pone una por toma. `prevista` es la hora elegida, si la hay, y `restada` dice si al
// marcarla se quitó una del bote.
// Lo olvidado se queda en su día: no se acumula para el siguiente.
import { ordenarTomas, unir } from "../modulos/colecciones.js";
import { diaSemana } from "./fechas.js";

const estaActivo = (datos, modulo) => datos.preferencias.modulos.includes(modulo);

// Qué pone cada elemento de un módulo en la lista del día.
const FILAS = {
  suplementos: ({ id, nombre, nota, tomas }) =>
    tomas.map((toma) => ({
      clave: `suplementos:${id}:${toma.id}`,
      titulo: nombre,
      detalle: nota,
      momento: toma.momento,
      ...(toma.hora ? { prevista: toma.hora } : {}),
    })),
  skincare: ({ id, nombre, producto, aparato, momento }) => [
    { clave: `skincare:${id}`, titulo: nombre, detalle: unir(producto, aparato), momento },
  ],
};
/** Los suplementos van en orden de toma; los pasos, como los haya ordenado la persona. */
const ordenar = (modulo, filas) =>
  modulo === "suplementos" ? ordenarTomas(filas.map((fila) => ({ momento: fila.momento, hora: fila.prevista ?? null, fila }))).map(({ fila }) => fila) : filas;

/** Lo que toca en un día según la configuración actual, en su orden. */
export function rutinasPrevistas(datos, clave) {
  return Object.keys(FILAS)
    .filter((modulo) => estaActivo(datos, modulo))
    .flatMap((modulo) => {
      const suyos = datos[modulo].filter((elemento) => elemento.dias.includes(diaSemana(clave)));
      return ordenar(modulo, suyos.flatMap(FILAS[modulo])).map(({ clave: suya, ...fila }) => ({ clave: suya, modulo, ...fila, hora: null }));
    });
}

/**
 * Pone al día la lista de `clave`. Lo ya marcado no cambia, aunque se edite o se borre
 * en la configuración, y los demás días quedan como estaban. Devuelve si ha habido cambios.
 */
export function ponerRutinasAlDia(datos, clave) {
  const antes = datos.rutinas[clave] ?? [];
  const marcadas = antes.filter((rutina) => rutina.hora);
  const nuevas = rutinasPrevistas(datos, clave).map(
    (prevista) => marcadas.find((marcada) => marcada.clave === prevista.clave) ?? prevista,
  );
  const despues = [...nuevas, ...marcadas.filter((marcada) => !nuevas.includes(marcada))];
  if (JSON.stringify(antes) === JSON.stringify(despues)) return false;
  datos.rutinas[clave] = despues;
  return true;
}

/** Rutinas de un módulo en un día, si está activo. */
export function rutinasDe(datos, clave, modulo) {
  if (!estaActivo(datos, modulo)) return [];
  return (datos.rutinas[clave] ?? []).filter((rutina) => rutina.modulo === modulo);
}

/** Pone o quita la hora de una rutina. Si el suplemento lleva la cuenta de su bote, resta o devuelve una toma. */
export function ponerHora(datos, rutina, hora) {
  const cambia = Boolean(rutina.hora) !== Boolean(hora);
  rutina.hora = hora;
  if (!cambia || rutina.modulo !== "suplementos") return;
  const suplemento = datos.suplementos.find(({ id }) => id === rutina.clave.split(":")[1]);
  if (hora && suplemento?.reponer && suplemento.quedan > 0) {
    suplemento.quedan -= 1;
    rutina.restada = true;
  } else if (!hora && rutina.restada) {
    delete rutina.restada;
    if (suplemento) suplemento.quedan += 1;
  }
}

export const contarMarcadas = (rutinas) => rutinas.filter((rutina) => rutina.hora).length;
