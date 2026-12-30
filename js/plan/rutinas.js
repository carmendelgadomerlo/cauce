// Rutinas del día: cosas que tocan o no según el día de la semana y no suman horas.
// Cada día guarda su propia lista, con la hora a la que se marcó cada una:
//   { clave, modulo, titulo, detalle, momento, hora: "09:05" o null }
// Lo olvidado se queda en su día: no se acumula para el siguiente.
import { unir } from "../modulos/colecciones.js";
import { diaSemana } from "./fechas.js";

const estaActivo = (datos, modulo) => datos.preferencias.modulos.includes(modulo);

// Qué se copia de cada módulo a la lista del día.
const TEXTO_DETALLE = {
  suplementos: (suplemento) => suplemento.nota,
  skincare: (paso) => unir(paso.producto, paso.aparato),
};

/** Lo que toca en un día según la configuración actual, en su orden. */
export function rutinasPrevistas(datos, clave) {
  return Object.keys(TEXTO_DETALLE)
    .filter((modulo) => estaActivo(datos, modulo))
    .flatMap((modulo) =>
      datos[modulo]
        .filter((elemento) => elemento.dias.includes(diaSemana(clave)))
        .map((elemento) => ({
          clave: `${modulo}:${elemento.id}`,
          modulo,
          titulo: elemento.nombre,
          detalle: TEXTO_DETALLE[modulo](elemento),
          momento: elemento.momento,
          hora: null,
        })),
    );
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

export const contarMarcadas = (rutinas) => rutinas.filter((rutina) => rutina.hora).length;
