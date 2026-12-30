// La interfaz que usan las pantallas para leer y guardar.
// `persistencia` decide dónde viven los datos: el navegador, la memoria (demo)
// y, más adelante, Supabase. Las pantallas no notan la diferencia.
import { buscarModulo } from "../modulos/catalogo.js";
import { esObjetivoAgua, ponerAguaAlDia } from "../modulos/agua.js";
import { COLECCIONES, limpiar } from "../modulos/colecciones.js";
import { ordenarCitas, proximasCitas } from "../plan/calendario.js";
import { aClave, aHora } from "../plan/fechas.js";
import { actividadesDe } from "../plan/actividades.js";
import { avanceSemanal, ponerAlDia, repartir } from "../plan/reparto.js";
import { minutosHechos, resumirEstadisticas, resumirSemana } from "../plan/resumen.js";
import { ponerRutinasAlDia, rutinasDe } from "../plan/rutinas.js";
import { leerCopia } from "./copia.js";

export const VERSION = 1;

const CITAS_EN_SEMANA = 5;

export function crearDatosVacios() {
  return {
    version: VERSION,
    preferencias: { maximoDiario: 240, modulos: ["plan"] },
    tareas: [],
    objetivos: [],
    deporte: [],
    suplementos: [],
    skincare: [],
    proyectos: [],
    libros: [],
    citas: [],
    energia: {}, // { "2026-12-30": 3 }
    actividades: {}, // { "2026-12-30": [lo que ponen los módulos ese día] }
    rutinas: {}, // { "2026-12-30": [suplementos y pasos de skincare, con su hora] }
    agua: { objetivo: null, dias: {} }, // dias: { "2026-12-30": [true, true, false] }
    aviso: null,
  };
}

/** Identificador único con el formato que usará Supabase (UUID v4). */
function crearId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const texto = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return texto.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

export function crearAlmacen(persistencia, ahora = () => new Date()) {
  const leer = () => persistencia.leer();
  const hoy = () => aClave(ahora());

  /** Datos con lo de hoy ya preparado. Lo usan todas las pantallas que suman, para que coincidan. */
  function leerAlDia() {
    const datos = leer();
    const cambios = [ponerAlDia(datos, hoy()), ponerAguaAlDia(datos, hoy()), ponerRutinasAlDia(datos, hoy())];
    if (cambios.includes(true)) persistencia.escribir(datos);
    return datos;
  }

  // Siempre se parte de lo último guardado, por si hay otra pestaña abierta.
  function cambiar(accion) {
    const datos = leer();
    const resultado = accion(datos);
    persistencia.escribir(datos);
    return resultado;
  }

  function lista(datos, coleccion) {
    if (!Object.hasOwn(COLECCIONES, coleccion)) throw new Error(`Lista desconocida: ${coleccion}`);
    return datos[coleccion];
  }

  function buscar(datos, coleccion, id) {
    const elemento = lista(datos, coleccion).find((uno) => uno.id === id);
    if (!elemento) throw new Error("Ese elemento ya no existe.");
    return elemento;
  }

  /** Objetivo con lo hecho y con los minutos que no caben antes de su fecha límite. */
  const conAvance = (datos, objetivo, reparto) => ({
    ...objetivo,
    hechos: minutosHechos(datos, objetivo),
    semana: objetivo.minutosSemana ? avanceSemanal(datos, objetivo, hoy()) : null,
    falta: reparto.falta.get(objetivo.id) ?? 0,
  });

  const estaVacio = (datos, id) => {
    if (id === "agua") return !datos.agua.objetivo;
    const coleccion = buscarModulo(id)?.coleccion;
    return Boolean(coleccion) && datos[coleccion].length === 0;
  };

  return {
    // --- Lo que muestra cada pantalla
    async cargarMenu() {
      return new Set(leer().preferencias.modulos);
    },

    async cargarDia() {
      const datos = leerAlDia();
      const fecha = hoy();
      const { modulos } = datos.preferencias;
      return {
        fecha,
        modulos: new Set(modulos),
        sinConfigurar: modulos.filter((id) => id !== "plan" && estaVacio(datos, id)),
        aviso: datos.aviso,
        citas: modulos.includes("calendario") ? ordenarCitas(datos.citas.filter((cita) => cita.fecha === fecha)) : [],
        energia: datos.energia[fecha] ?? null,
        tareas: datos.tareas.filter((tarea) => tarea.fecha === fecha),
        pendientes: datos.tareas.filter((tarea) => tarea.fecha < fecha && !tarea.hecha),
        actividades: actividadesDe(datos, fecha),
        suplementos: rutinasDe(datos, fecha, "suplementos"),
        skincare: rutinasDe(datos, fecha, "skincare"),
        vasos: modulos.includes("agua") ? (datos.agua.dias[fecha] ?? null) : null,
        proyectos: modulos.includes("proyectos")
          ? datos.proyectos.filter((proyecto) => proyecto.estado === "en-marcha" && proyecto.siguiente)
          : [],
      };
    },

    async cargarSemana() {
      const datos = leerAlDia();
      const conCitas = datos.preferencias.modulos.includes("calendario");
      return {
        ...resumirSemana(datos, hoy()),
        citas: conCitas ? proximasCitas(datos.citas, hoy(), CITAS_EN_SEMANA) : [],
      };
    },

    async cargarEstadisticas() {
      return resumirEstadisticas(leerAlDia(), hoy());
    },

    async cargarObjetivos() {
      const datos = leerAlDia();
      const reparto = repartir(datos, hoy());
      return datos.objetivos.map((objetivo) => conAvance(datos, objetivo, reparto));
    },

    async cargarObjetivo(id) {
      const datos = leerAlDia();
      const objetivo = datos.objetivos.find((uno) => uno.id === id);
      if (!objetivo) return null;
      const proximas = datos.tareas
        .filter((tarea) => tarea.objetivoId === id && !tarea.hecha)
        .sort((una, otra) => una.fecha.localeCompare(otra.fecha));
      const reparto = repartir(datos, hoy());
      const dias = [...reparto.porDia]
        .map(([fecha, bloques]) => ({ fecha, minutos: bloques.find((bloque) => bloque.objetivoId === id)?.minutos }))
        .filter((dia) => dia.minutos)
        .sort((uno, otro) => uno.fecha.localeCompare(otro.fecha));
      return { ...conAvance(datos, objetivo, reparto), proximas, dias, vencido: objetivo.fechaLimite < hoy() };
    },

    async cargarPreferencias() {
      const datos = leer();
      const { maximoDiario, modulos } = datos.preferencias;
      return { maximoDiario, modulos: new Set(modulos), estaVacio: (id) => estaVacio(datos, id) };
    },

    async cargarAgua() {
      return { objetivo: leer().agua.objetivo };
    },

    // --- Listas: tareas, objetivos, citas y las de cada módulo
    async listar(coleccion) {
      const elementos = lista(leer(), coleccion);
      // Las tareas ya hechas de otros días no hace falta gestionarlas.
      if (coleccion === "tareas") return elementos.filter((tarea) => !tarea.hecha || tarea.fecha >= hoy());
      return elementos;
    },

    /** Crea un elemento nuevo o, si trae `id`, cambia el que ya existe. */
    async guardar(coleccion, elemento) {
      return cambiar((datos) => {
        const limpio = limpiar(coleccion, elemento);
        if (coleccion === "objetivos") {
          // Desde qué día cuentan las horas por semana, para no pedir la semana entera si ya ha empezado.
          const anterior = datos.objetivos.find((objetivo) => objetivo.id === elemento.id);
          const yaEra = anterior?.minutosSemana > 0;
          if (limpio.minutosSemana) limpio.semanalDesde = (yaEra && anterior.semanalDesde) || hoy();
        }
        if (elemento.id) return Object.assign(buscar(datos, coleccion, elemento.id), limpio).id;
        const nuevo = { id: crearId(), ...limpio, ...(coleccion === "tareas" ? { hecha: false } : {}) };
        lista(datos, coleccion).push(nuevo);
        return nuevo.id;
      });
    },

    async borrar(coleccion, id) {
      cambiar((datos) => {
        datos[coleccion] = lista(datos, coleccion).filter((elemento) => elemento.id !== id);
        // Las tareas de un objetivo borrado se quedan, sin objetivo.
        if (coleccion === "objetivos") {
          for (const tarea of datos.tareas) if (tarea.objetivoId === id) tarea.objetivoId = null;
        }
      });
    },

    /** Cambia el orden: pone cada elemento en el sitio del otro. */
    async intercambiar(coleccion, unId, otroId) {
      cambiar((datos) => {
        const elementos = lista(datos, coleccion);
        const uno = elementos.indexOf(buscar(datos, coleccion, unId));
        const otro = elementos.indexOf(buscar(datos, coleccion, otroId));
        [elementos[uno], elementos[otro]] = [elementos[otro], elementos[uno]];
      });
    },

    // --- Lo que se marca cada día
    async marcarTarea(id, hecha) {
      cambiar((datos) => {
        const tarea = buscar(datos, "tareas", id);
        tarea.hecha = hecha;
        // Una tarea atrasada cuenta en el día en que se hace.
        if (hecha && tarea.fecha < hoy()) tarea.fecha = hoy();
      });
    },

    async pasarAHoy(id) {
      cambiar((datos) => {
        buscar(datos, "tareas", id).fecha = hoy();
      });
    },

    async marcarActividad(fecha, clave, hecha) {
      cambiar((datos) => {
        const actividad = datos.actividades[fecha]?.find((una) => una.clave === clave);
        if (!actividad) throw new Error("Esa actividad ya no existe.");
        actividad.hecha = hecha;
      });
    },

    /**
     * Marca o desmarca varias rutinas a la vez y devuelve la hora guardada de cada una.
     * Las que ya estaban marcadas (por ejemplo, en otra pestaña) conservan su primera hora.
     */
    async marcarRutinas(fecha, claves, hecha) {
      return cambiar((datos) =>
        claves.map((clave) => {
          const rutina = datos.rutinas[fecha]?.find((una) => una.clave === clave);
          if (!rutina) throw new Error("Eso ya no está en la lista de hoy.");
          rutina.hora = hecha ? (rutina.hora ?? aHora(ahora())) : null;
          return rutina.hora;
        }),
      );
    },

    async guardarEnergia(fecha, nivel) {
      if (![1, 2, 3, 4, 5].includes(nivel)) throw new Error("La energía va del 1 al 5.");
      cambiar((datos) => {
        datos.energia[fecha] = nivel;
      });
    },

    /** Llena o vacía un vaso. `indice` empieza en 0. */
    async marcarVaso(fecha, indice, lleno) {
      cambiar((datos) => {
        const vasos = datos.agua.dias[fecha];
        if (vasos?.[indice] === undefined) throw new Error("Ese vaso ya no existe.");
        vasos[indice] = lleno;
      });
    },

    async guardarObjetivoAgua(vasos) {
      if (!esObjetivoAgua(vasos)) throw new Error("Objetivo de vasos no válido.");
      cambiar((datos) => {
        datos.agua.objetivo = vasos;
        ponerAguaAlDia(datos, hoy());
      });
    },

    async cerrarAviso() {
      cambiar((datos) => {
        datos.aviso = null;
      });
    },

    // --- Preferencias
    async activarModulo(id, activo) {
      const modulo = buscarModulo(id);
      if (!modulo?.disponible || modulo.fijo) throw new Error("Ese módulo no se puede cambiar.");
      cambiar(({ preferencias }) => {
        preferencias.modulos = preferencias.modulos.filter((uno) => uno !== id);
        if (activo) preferencias.modulos.push(id);
      });
    },

    async guardarMaximoDiario(minutos) {
      if (!Number.isInteger(minutos) || minutos < 30 || minutos > 1440) throw new Error("Máximo diario no válido.");
      cambiar(({ preferencias }) => {
        preferencias.maximoDiario = minutos;
      });
    },

    /** Copia de todos los datos, en texto JSON. */
    async exportar() {
      return JSON.stringify(leer(), null, 2);
    },

    /** Comprueba una copia sin guardar nada y dice qué contiene. */
    async revisarCopia(texto) {
      const { tareas, objetivos } = leerCopia(texto, crearDatosVacios());
      return { tareas: tareas.length, objetivos: objetivos.length };
    },

    /** Sustituye todos los datos por los de la copia. */
    async restaurar(texto) {
      persistencia.escribir(leerCopia(texto, crearDatosVacios()));
    },
  };
}
