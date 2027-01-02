// Lee una copia descargada antes. El archivo puede venir de cualquier sitio, así que
// se comprueba entero y solo se aceptan los campos conocidos.
import { buscarModulo } from "../modulos/catalogo.js";
import { esObjetivoAgua } from "../modulos/agua.js";
import { COLECCIONES, esFigura, limpiar, MODOS_TAREA, MOMENTOS } from "../modulos/colecciones.js";
import { esAnimo } from "../plan/animo.js";
import { esCentimos, SALDO_MAXIMO } from "../plan/dinero.js";
import { esClave, esHora } from "../plan/fechas.js";
import { crearSubida } from "../plan/montana.js";
import { MODULOS_MEDIDOS } from "../plan/resultados.js";
import { esLamina } from "../modulos/laminas.js";
import { ETIQUETA_MAXIMA } from "../modulos/metas.js";
import { esClaveTablero, esSemilla, PIEZAS_MAXIMAS, TEXTO_MAXIMO } from "../plan/tablero.js";
import { migrar, MODULOS_NUEVOS } from "./migrar.js";

const exigir = (condicion) => {
  if (!condicion) throw new Error("La copia no es válida.");
};
const esObjeto = (valor) => typeof valor === "object" && valor !== null && !Array.isArray(valor);
const esId = (valor) => typeof valor === "string" && /^[\w-]{1,64}$/.test(valor);
const esEntero = (valor, maximo) => Number.isInteger(valor) && valor >= 0 && valor <= maximo;
const esMinutos = (valor) => esEntero(valor, 24 * 60);
const esPaginas = (valor) => esEntero(valor, 20_000);
const esVeces = (valor) => esEntero(valor, 6) && valor > 0;
const esBooleano = (valor) => typeof valor === "boolean";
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
  exigir((fecha === null ? dia === null && fin === null : esClave(fecha) && esDia(dia)) && (fin === null ? diaFin === null : esClave(fin) && esDia(diaFin)));
  return { fecha, fin, dia, diaFin };
}

// Lo que guarda cada lista además de los campos de su formulario.
const EXTRAS = {
  tareas: ({ hecha }) => {
    exigir(typeof hecha === "boolean");
    return { hecha };
  },
  objetivos: (objetivo) => leerOpcionales(objetivo, { semanalDesde: esClave, conseguido: esBooleano }),
  proyectos: (proyecto) => ({
    ...leerOpcionales(proyecto, { objetivoId: esId }),
    ...(proyecto.pasos === undefined ? {} : { pasos: leerPasos(proyecto.pasos) }),
  }),
  citas: (cita) => leerOpcionales(cita, { hecha: esBooleano }),
  cuentas: ({ cerrada = null }) => {
    exigir(cerrada === null || esClave(cerrada));
    return { cerrada };
  },
  suplementos: (suplemento) => leerOpcionales(suplemento, { avisado: esBooleano }),
  // `minutos`: el tiempo de lectura de antes de contar por páginas. Ya no se usa, pero no se pierde.
  libros: (libro) => leerOpcionales(libro, { minutos: esMinutos, foto: esId }),
  guardados: (guardado) => leerOpcionales(guardado, { visitado: esBooleano, citaId: esId }),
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
      ...leerOpcionales(renovacion, { pospuesto: esClave, suplementoId: esId }),
    };
  },
};

/** Pasos ya hechos de un proyecto. */
function leerPasos(pasos) {
  exigir(Array.isArray(pasos));
  return pasos.map((paso) => {
    exigir(esObjeto(paso) && typeof paso.texto === "string" && paso.texto.length <= 120 && esClave(paso.fecha));
    return { texto: paso.texto, fecha: paso.fecha };
  });
}

function leerTablero(tablero) {
  exigir(esObjeto(tablero));
  return Object.fromEntries(
    Object.entries(tablero).map(([clave, uno]) => {
      exigir(esClaveTablero(clave) && esObjeto(uno) && esSemilla(uno.semilla));
      exigir(Array.isArray(uno.piezas) && uno.piezas.length <= PIEZAS_MAXIMAS);
      const piezas = uno.piezas.map((pieza) => {
        exigir(esObjeto(pieza) && esId(pieza.id) && ["foto", "texto"].includes(pieza.tipo));
        const { id, tipo, texto, etiqueta, foto, objetivoId } = pieza;
        exigir(typeof etiqueta === "string" && etiqueta.length <= ETIQUETA_MAXIMA);
        exigir(typeof texto === "string" && texto.length <= TEXTO_MAXIMO && (tipo === "foto" ? esId(foto) : foto === null || esLamina(foto)));
        exigir(objetivoId === null || esId(objetivoId));
        return { id, tipo, texto, etiqueta, foto, objetivoId };
      });
      return [clave, { semilla: uno.semilla, piezas }];
    }),
  );
}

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
  return { clave, modulo, titulo, detalle, momento, ...leerOpcionales(rutina, { prevista: esHora, porSemana: esVeces }), hora, ...leerOpcionales(rutina, { restada: esBooleano }) };
}

/** Saldos de un día: { id de la cuenta: { saldo, movimiento } }. Los de una cuenta que no está se quitan. */
const leerSaldos = (cuentas) => (saldos) => {
  exigir(esObjeto(saldos));
  for (const uno of Object.values(saldos)) exigir(esObjeto(uno) && esCentimos(uno.saldo) && esCentimos(uno.movimiento, -SALDO_MAXIMO));
  return Object.fromEntries(Object.entries(saldos).filter(([id]) => cuentas.has(id)).map(([id, { saldo, movimiento }]) => [id, { saldo, movimiento }]));
};
const sinVacios = (dias) => Object.fromEntries(Object.entries(dias).filter(([, valor]) => Object.keys(valor).length));

/** Lo hecho y lo previsto de un día, módulo a módulo. */
function leerResultado(partes) {
  exigir(Array.isArray(partes));
  return partes.map((parte) => {
    exigir(esObjeto(parte) && MODULOS_MEDIDOS.includes(parte.modulo) && [parte.hecho, parte.previsto].every((valor) => esEntero(valor, 1e6)));
    return { modulo: parte.modulo, hecho: parte.hecho, previsto: parte.previsto };
  });
}

/** Qué se ha movido hoy, para poder avisar y deshacer. */
function leerCambios(cambios) {
  const leerParte = ({ id, fecha, minutos }) => {
    exigir(esId(id) && esClave(fecha) && esMinutos(minutos));
    return { id, fecha, minutos };
  };
  exigir(Array.isArray(cambios));
  return cambios.map((cambio) => {
    exigir(esObjeto(cambio) && ["atraso", "energia"].includes(cambio.motivo) && Array.isArray(cambio.partes) && cambio.partes.every(esObjeto));
    return { motivo: cambio.motivo, ...leerParte(cambio), partes: cambio.partes.map(leerParte) };
  });
}

function leerAligerado({ dia, minutos, objetivos, visto }) {
  exigir((dia === null || esClave(dia)) && esEntero(minutos, 1e6) && typeof visto === "boolean" && Array.isArray(objetivos));
  exigir(objetivos.every((uno) => esObjeto(uno) && esId(uno.id) && esMinutos(uno.minutos)));
  return { dia, minutos, objetivos: objetivos.map((uno) => ({ id: uno.id, minutos: uno.minutos })), visto };
}

/** Convierte el texto de una copia en datos listos para guardar, o lanza un error. */
export const leerCopia = (texto, vacios) => revisarDatos(JSON.parse(texto), vacios);

/**
 * Comprueba unos datos enteros, vengan de una copia o de la nube. Con `conAvisos`, conserva también lo que se
 * ha movido y aligerado hoy, que en una copia no se restaura.
 */
export function revisarDatos(originales, vacios, { conAvisos = false } = {}) {
  // Los antiguos se pasan antes al formato actual.
  const datos = migrar(originales, vacios);

  const { maximoDiario, modulos, nombre, orden, frases, cuandoNoDaTiempo, novedades, figura } = datos.preferencias;
  exigir(figura === null || esFigura(figura));
  exigir(MODOS_TAREA.some(({ id }) => id === cuandoNoDaTiempo));
  exigir(novedades === null || (Array.isArray(novedades) && novedades.every((id) => MODULOS_NUEVOS.includes(id))));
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
  const tablero = leerTablero(datos.tablero);
  for (const pieza of Object.values(tablero).flatMap(({ piezas }) => piezas)) {
    if (!objetivos.has(pieza.objetivoId)) pieza.objetivoId = null;
  }

  exigir(esObjeto(datos.agua) && (datos.agua.objetivo === null || esObjetivoAgua(datos.agua.objetivo)));

  exigir(typeof datos.dinero.tarjeta === "boolean");

  exigir(datos.resultados.desde === null || esClave(datos.resultados.desde));

  const { dia: diaFrase, id: idFrase, vistas } = datos.frase;
  exigir((diaFrase === null || esClave(diaFrase)) && (idFrase === null || esId(idFrase)));
  exigir(Array.isArray(vistas) && vistas.every(esId));

  // De la recolocación de una copia solo se conserva el día, para no mover dos veces.
  const { dia, deshecho, cambios } = datos.recolocacion ?? {};
  exigir((dia === null || esClave(dia)) && typeof deshecho === "boolean");

  return {
    ...vacios,
    ...listas,
    saldos: sinVacios(leerDias(datos.saldos, leerSaldos(new Set(listas.cuentas.map(({ id }) => id))))),
    dinero: { tarjeta: datos.dinero.tarjeta },
    tablero,
    ampliados: leerDias(datos.ampliados, (minutos) => {
      exigir(esMinutos(minutos));
      return minutos;
    }),
    recolocacion: { dia, deshecho, cambios: conAvisos ? leerCambios(cambios) : [] },
    ...(conAvisos ? { aligerado: leerAligerado(datos.aligerado) } : {}),
    preferencias: {
      maximoDiario,
      modulos: ["plan", ...new Set(modulos.filter((id) => id !== "plan" && buscarModulo(id)?.disponible))],
      nombre: nombre.trim(),
      orden: [...new Set(orden.filter((id) => buscarModulo(id)?.tarjeta))],
      frases,
      cuandoNoDaTiempo,
      novedades,
      figura,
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
    resultados: { desde: datos.resultados.desde, dias: leerDias(datos.resultados.dias, leerResultado) },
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
