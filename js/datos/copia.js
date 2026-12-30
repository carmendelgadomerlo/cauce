// Lee una copia descargada antes. El archivo puede venir de cualquier sitio, así que
// se comprueba entero y solo se aceptan los campos conocidos.
import { buscarModulo } from "../modulos/catalogo.js";
import { esObjetivoAgua } from "../modulos/agua.js";
import { COLECCIONES, limpiar, MOMENTOS } from "../modulos/colecciones.js";
import { esAnimo } from "../plan/animo.js";
import { esClave, esHora } from "../plan/fechas.js";
import { crearSubida } from "../plan/montana.js";
import { migrar } from "./migrar.js";

const exigir = (condicion) => {
  if (!condicion) throw new Error("La copia no es válida.");
};
const esObjeto = (valor) => typeof valor === "object" && valor !== null && !Array.isArray(valor);
const esId = (valor) => typeof valor === "string" && /^[\w-]{1,64}$/.test(valor);
const esEntero = (valor, maximo) => Number.isInteger(valor) && valor >= 0 && valor <= maximo;
const esMinutos = (valor) => esEntero(valor, 24 * 60);
const esPaginas = (valor) => esEntero(valor, 20_000);
const ORIGENES_FRASES = ["todas", "cauce", "mias", "ninguna"];

/** Copia los campos opcionales que existan, si son válidos. */
function leerOpcionales(origen, reglas) {
  const leidos = {};
  for (const [campo, esValido] of Object.entries(reglas)) {
    if (origen[campo] === undefined || origen[campo] === null) continue;
    exigir(esValido(origen[campo]));
    leidos[campo] = origen[campo];
  }
  return leidos;
}

function leerFechas({ fecha, fin, dia, diaFin }) {
  const esDia = (valor) => Number.isInteger(valor) && valor >= 1 && valor <= 31;
  exigir(esClave(fecha) && esDia(dia) && (fin === null ? diaFin === null : esClave(fin) && esDia(diaFin)));
  return { fecha, fin, dia, diaFin };
}

// Lo que guarda cada lista además de los campos de su formulario.
const EXTRAS = {
  tareas: ({ hecha }) => {
    exigir(typeof hecha === "boolean");
    return { hecha };
  },
  objetivos: (objetivo) => leerOpcionales(objetivo, { semanalDesde: esClave, conseguido: (valor) => typeof valor === "boolean" }),
  proyectos: (proyecto) => leerOpcionales(proyecto, { objetivoId: esId }),
  renovaciones: (renovacion) => {
    const { hecha, historial } = renovacion;
    exigir(typeof hecha === "boolean" && Array.isArray(historial));
    return {
      ...leerFechas(renovacion),
      hecha,
      historial: historial.map((una) => {
        exigir(esObjeto(una) && esClave(una.hecha));
        return { ...leerFechas(una), hecha: una.hecha };
      }),
    };
  },
};

function leerLista(coleccion, elementos) {
  exigir(Array.isArray(elementos));
  const ids = new Set();
  return elementos.map((elemento) => {
    exigir(esObjeto(elemento) && esId(elemento.id) && !ids.has(elemento.id));
    ids.add(elemento.id);
    return { id: elemento.id, ...limpiar(coleccion, elemento), ...EXTRAS[coleccion]?.(elemento) };
  });
}

/** Objeto con un valor por día: { "2026-12-30": valor }. */
function leerDias(dias, leerValor) {
  exigir(esObjeto(dias));
  return Object.fromEntries(
    Object.entries(dias).map(([clave, valor]) => {
      exigir(esClave(clave));
      return [clave, leerValor(valor)];
    }),
  );
}

function leerActividad(actividad) {
  exigir(esObjeto(actividad));
  const { clave, modulo, objetivoId, titulo, minutos, hecha } = actividad;
  exigir(typeof clave === "string" && clave.length <= 100 && buscarModulo(modulo)?.disponible);
  exigir(typeof titulo === "string" && titulo.length <= 300 && esMinutos(minutos) && typeof hecha === "boolean");
  const opcionales = { objetivoId: esId, apuntado: esMinutos, paginas: esPaginas, leidas: esPaginas, sumadas: esPaginas };
  return { clave, modulo, titulo, minutos, hecha, ...leerOpcionales(actividad, opcionales) };
}

function leerRutina(rutina) {
  exigir(esObjeto(rutina));
  const { clave, modulo, titulo, detalle, momento, hora } = rutina;
  exigir(typeof clave === "string" && clave.length <= 100 && buscarModulo(modulo)?.disponible);
  exigir([titulo, detalle].every((texto) => typeof texto === "string" && texto.length <= 300));
  exigir(MOMENTOS.some((uno) => uno.id === momento));
  exigir(hora === null || esHora(hora));
  return { clave, modulo, titulo, detalle, momento, hora };
}

/** Convierte el texto de una copia en datos listos para guardar, o lanza un error. */
export function leerCopia(texto, vacios) {
  // Una copia antigua se pasa antes al formato actual.
  const datos = migrar(JSON.parse(texto), vacios);

  const { maximoDiario, modulos, nombre, orden, frases } = datos.preferencias;
  exigir(Array.isArray(modulos) && Array.isArray(orden) && ORIGENES_FRASES.includes(frases));
  exigir(typeof nombre === "string" && nombre.length <= 40);
  exigir(Number.isInteger(maximoDiario) && maximoDiario >= 30 && maximoDiario <= 1440);

  const listas = Object.fromEntries(
    Object.keys(COLECCIONES).map((coleccion) => [coleccion, leerLista(coleccion, datos[coleccion])]),
  );
  const objetivos = new Set(listas.objetivos.map((objetivo) => objetivo.id));
  for (const uno of [...listas.tareas, ...listas.proyectos]) {
    if (uno.objetivoId && !objetivos.has(uno.objetivoId)) uno.objetivoId = null;
  }

  exigir(esObjeto(datos.agua) && (datos.agua.objetivo === null || esObjetivoAgua(datos.agua.objetivo)));

  const { dia: diaFrase, id: idFrase, vistas } = datos.frase;
  exigir((diaFrase === null || esClave(diaFrase)) && (idFrase === null || esId(idFrase)));
  exigir(Array.isArray(vistas) && vistas.every(esId));

  // De la recolocación solo se conserva el día, para no mover dos veces. Los avisos y lo aligerado hoy no se restauran.
  const { dia, deshecho } = datos.recolocacion ?? {};
  exigir((dia === null || esClave(dia)) && typeof deshecho === "boolean");

  return {
    ...vacios,
    ...listas,
    recolocacion: { dia, deshecho, cambios: [] },
    preferencias: {
      maximoDiario,
      modulos: ["plan", ...new Set(modulos.filter((id) => id !== "plan" && buscarModulo(id)?.disponible))],
      nombre: nombre.trim(),
      orden: [...new Set(orden.filter((id) => buscarModulo(id)?.tarjeta))],
      frases,
    },
    frase: { dia: diaFrase, id: idFrase, vistas },
    montana: Object.fromEntries(
      Object.keys(vacios.montana).map((periodo) => {
        const { avance, metas, celebrada } = { ...crearSubida(), ...datos.montana[periodo] };
        exigir(typeof avance === "number" && avance >= 0 && avance <= 1 && esEntero(metas, 1e6) && typeof celebrada === "string");
        return [periodo, { avance, metas, celebrada }];
      }),
    ),
    animo: leerDias(datos.animo, (valor) => {
      exigir(esAnimo(valor));
      return valor;
    }),
    energia: leerDias(datos.energia, (nivel) => {
      exigir([1, 2, 3, 4, 5].includes(nivel));
      return nivel;
    }),
    actividades: leerDias(datos.actividades, (lista) => {
      exigir(Array.isArray(lista));
      return lista.map(leerActividad);
    }),
    rutinas: leerDias(datos.rutinas, (lista) => {
      exigir(Array.isArray(lista));
      return lista.map(leerRutina);
    }),
    agua: {
      objetivo: datos.agua.objetivo,
      dias: leerDias(datos.agua.dias, (vasos) => {
        exigir(Array.isArray(vasos) && esObjetivoAgua(vasos.length) && vasos.every((vaso) => typeof vaso === "boolean"));
        return vasos;
      }),
    },
  };
}
