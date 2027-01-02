// La interfaz que usan las pantallas para leer y guardar.
// `persistencia` decide dónde viven los datos: el navegador, la memoria (demo)
// o la cuenta (js/datos/cuenta.js). Las pantallas no notan la diferencia.
import { crearAlbum } from "./album.js";
import { crearFotosMemoria } from "./fotos.js";
import { buscarModulo, ZONAS } from "../modulos/catalogo.js";
import { contarVasos, esObjetivoAgua, ponerAguaAlDia } from "../modulos/agua.js";
import { COLECCIONES, esFigura, ESTADOS_COMPRA, LAS_DOS, limpiar, MODOS_TAREA } from "../modulos/colecciones.js";
import { dibujarDeLaColeccion } from "../modulos/dibujante.js";
import { resumirDinero } from "../plan/dinero.js";
import { ordenarCitas, proximasCitas } from "../plan/calendario.js";
import { aClave, aHora, esClave } from "../plan/fechas.js";
import { idDe } from "../plan/ids.js";
import { actividadesDe, proximoDeporte } from "../plan/actividades.js";
import { esAnimo, esEditable } from "../plan/animo.js";
import { actividadDe, apuntar, estaAcabado, irAPagina, marcarActividad, minutosDeProyecto, paginasLeidas } from "../plan/apuntes.js";
import { minutosHechosDe, minutosPrevistosDe } from "../plan/duracion.js";
import { aligerar, deshacerAligerar, puedeAligerar, resumirAligerado } from "../plan/aligerar.js";
import { resumirEnergia } from "../plan/energia.js";
import { aplicarOpcion, calcularOpciones, maximoParaPendientes } from "../plan/opciones.js";
import { sugerirGuardados } from "../plan/guardados.js";
import {
  cambiosVigentes,
  crearRecolocacion,
  dejarAMedias,
  deshacerRecolocacion,
  esDemasiadoLarga,
  olvidarCambios,
  puedeQuedarAMedias,
  recolocar,
  recolocarAlDia,
} from "../plan/recolocacion.js";
import { avanceSemanal, bloquesDe, crearAligerado, estaParado, minutosOcupados, ponerAlDia, repartir } from "../plan/reparto.js";
import { apuntarSubida, calcularMontana, compararSubida, crearSubidas, estaConseguido } from "../plan/montana.js";
import { crearFrase, fraseDeHoy, ponerFraseAlDia } from "../plan/frases.js";
import { conDias, deshacerHecha, marcarHecha, recordatoriosDeInicio } from "../plan/renovaciones.js";
import { ponerReposicionAlDia } from "../plan/reponer.js";
import { cerrarDias, corregirDia, crearResultados, resultadosHasta } from "../plan/resultados.js";
import { minutosHechos, resumirEstadisticas, resumirSemana } from "../plan/resumen.js";
import { diasHechos, ponerHora, ponerRutinasAlDia, rutinasDe } from "../plan/rutinas.js";
import { clavesDe, crearTablero } from "../plan/tablero.js";
import { leerCopia } from "./copia.js";
import { crearDinero, quitarSaldos } from "./dinero.js";
import { VERSION } from "./migrar.js";

const CITAS_EN_SEMANA = 5;
const RECORDATORIOS_PROXIMOS = 5;
const ORIGENES_FRASES = ["todas", "cauce", "mias", "ninguna"];

export function crearDatosVacios() {
  return {
    version: VERSION,
    // orden: tarjetas de Inicio, de la primera a la última. frases: "todas", "cauce", "mias" o "ninguna".
    // cuandoNoDaTiempo: "partir" o "completa". novedades: módulos encendidos al actualizar, hasta que se
    // cierra el aviso; null si nunca se ha actualizado desde un formato anterior. figura: el dibujo de
    // deporte, "mujer", "hombre" o "ninguna"; null hasta que se elige.
    preferencias: { maximoDiario: 240, modulos: ["plan"], nombre: "", orden: [], frases: "todas", cuandoNoDaTiempo: "partir", novedades: null, figura: null },
    tareas: [],
    objetivos: [],
    deporte: [],
    suplementos: [],
    skincare: [],
    proyectos: [],
    libros: [],
    renovaciones: [],
    frases: [], // las propias
    citas: [],
    guardados: [],
    compra: [],
    cuentas: [], // las de «Mi dinero»; ver js/plan/dinero.js
    saldos: {}, // { "2026-12-30": { [id de la cuenta]: { saldo, movimiento } } }, en céntimos
    dinero: { tarjeta: false }, // si «Mi dinero» sale también en Inicio
    tablero: {}, // las metas de cada año y de cada semestre; ver js/plan/tablero.js
    ampliados: {}, // { "2026-12-30": 360 }: días con más horas de las habituales
    energia: {}, // { "2026-12-30": 3 }
    actividades: {}, // { "2026-12-30": [lo que ponen los módulos ese día] }
    rutinas: {}, // { "2026-12-30": [suplementos y pasos de skincare, con su hora] }
    agua: { objetivo: null, dias: {} }, // dias: { "2026-12-30": [true, true, false] }
    animo: {}, // { "2026-12-30": "genial" }: colores de «Tus días» elegidos a mano
    resultados: crearResultados(), // lo hecho cada día; ver js/plan/resultados.js
    frase: crearFrase(), // la de hoy y las que ya han salido; ver js/plan/frases.js
    montana: crearSubidas(), // hasta dónde se vio subir; ver js/plan/montana.js
    aligerado: crearAligerado(), // lo que hoy se ha quitado por poca energía
    recolocacion: crearRecolocacion(), // tareas movidas hoy; ver js/plan/recolocacion.js
  };
}

/** Identificador al azar, para lo que crea la persona (UUID v4). */
function crearId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const texto = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return texto.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

export function crearAlmacen(persistencia, ahora = () => new Date(), fotos = crearFotosMemoria(), dibujar = dibujarDeLaColeccion) {
  const leer = () => persistencia.leer();
  const hoy = () => aClave(ahora());

  /** Para lo que la app crea sola: el mismo id en todos los dispositivos. Ver js/plan/ids.js. */
  const crearIdFijo = (datos) => (...origen) => {
    const ocupados = new Set([...datos.tareas, ...datos.renovaciones].map(({ id }) => id));
    let id = idDe(...origen);
    while (ocupados.has(id)) id = idDe(id);
    return id;
  };

  /** Datos con lo de hoy ya preparado. Lo usan todas las pantallas que suman, para que coincidan. */
  function leerAlDia() {
    const datos = leer();
    const cambios = [
      cerrarDias(datos, hoy()), // Antes de mover nada: cuenta el día como quedó.
      recolocarAlDia(datos, hoy(), crearIdFijo(datos)), // Antes que el reparto, que cuenta con las tareas de cada día.
      ponerAlDia(datos, hoy()),
      ponerAguaAlDia(datos, hoy()),
      ponerRutinasAlDia(datos, hoy()),
      ponerReposicionAlDia(datos, hoy(), crearIdFijo(datos)),
      ponerFraseAlDia(datos, hoy()),
    ];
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

  /** Cambia algo de un día. Si ya había terminado, pone al día su resultado. */
  const cambiarDia = (fecha, modulo, accion) =>
    cambiar((datos) => {
      const resultado = accion(datos);
      corregirDia(datos, fecha, modulo);
      return resultado;
    });

  /** Prueba otra vez con las tareas que no cabían, salvo si hoy se ha deshecho la recolocación. */
  function reintentar(datos) {
    if (datos.recolocacion.dia === hoy() && !datos.recolocacion.deshecho) recolocar(datos, hoy(), crearIdFijo(datos));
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

  /** Al volver a poner en marcha un proyecto, sus horas por semana cuentan desde hoy. */
  function reanudar(datos, proyecto, cambiarProyecto) {
    const antes = estaParado(datos, proyecto.objetivoId);
    cambiarProyecto();
    const objetivo = datos.objetivos.find((uno) => uno.id === proyecto.objetivoId);
    if (antes && !estaParado(datos, proyecto.objetivoId) && objetivo?.minutosSemana) objetivo.semanalDesde = hoy();
  }

  const contarProyectos = (datos, estado) => datos.proyectos.filter((proyecto) => proyecto.estado === estado).length;

  const estaVacio = (datos, id) => {
    if (id === "agua") return !datos.agua.objetivo;
    if (id === "dinero") return !datos.cuentas.length;
    const coleccion = buscarModulo(id)?.coleccion;
    return Boolean(coleccion) && datos[coleccion].length === 0;
  };

  /** Tarjetas de Inicio: las de módulos activos, en el orden elegido. */
  function tarjetasDe({ preferencias: { modulos, orden }, dinero }) {
    // La de «Mi dinero» se elige aparte: estar activo no basta para que salga.
    const activas = ZONAS.flatMap((zona) => zona.modulos).filter((id) => modulos.includes(id) && (id !== "dinero" || dinero.tarjeta));
    return [...orden.filter((id) => activas.includes(id)), ...activas.filter((id) => !orden.includes(id))];
  }

  /** Tablero de una clave. `conseguida`: si la pieza abre un objetivo ya conseguido. Se calcula, no se guarda. */
  function tableroDe(datos, clave) {
    const { semilla, piezas } = datos.tablero[clave] ?? crearTablero();
    const conseguidos = new Set(datos.objetivos.filter((objetivo) => estaConseguido({ ...objetivo, hechos: minutosHechos(datos, objetivo) })).map(({ id }) => id));
    return { clave, semilla, piezas: piezas.map((pieza) => ({ ...pieza, conseguida: conseguidos.has(pieza.objetivoId) })) };
  }

  const album = crearAlbum({ leer, cambiar, hoy, fotos, crearId, tableroDe, dibujar });
  const dinero = crearDinero({ leerAlDia, cambiar, hoy, crearId, buscar });

  /** Añade un objetivo y enciende Visión, que es donde se ve. */
  function anadirObjetivo(datos, objetivo) {
    const nuevo = { id: crearId(), ...limpiar("objetivos", objetivo) };
    if (nuevo.minutosSemana) nuevo.semanalDesde = hoy();
    datos.objetivos.push(nuevo);
    const { modulos } = datos.preferencias;
    if (!modulos.includes("vision")) modulos.push("vision");
    return nuevo.id;
  }

  /** Guarda una cita y enciende el calendario, que es donde se ve. */
  function anadirCita(datos, cita) {
    const nueva = { id: crearId(), ...limpiar("citas", cita) };
    datos.citas.push(nueva);
    const { modulos } = datos.preferencias;
    if (!modulos.includes("calendario")) modulos.push("calendario");
    return nueva.id;
  }

  /** Cambia lo leído hoy de un libro. `cambio` recibe los datos. Devuelve cómo deshacerlo y si se ha acabado. */
  function cambiarLectura(id, cambio) {
    leerAlDia();
    const fecha = hoy();
    return cambiar((datos) => {
      const { clave } = actividadDe(datos, fecha, "libros", id);
      const libro = datos.libros.find((uno) => uno.id === id);
      const antes = { actividad: structuredClone(datos.actividades[fecha]?.find((una) => una.clave === clave)), pagina: libro.paginaActual };
      const resultado = cambio(datos, fecha);
      const deshacer = async () =>
        cambiar((ahora) => {
          reponerActividad(ahora, fecha, clave, antes.actividad);
          const suyo = ahora.libros.find((uno) => uno.id === id);
          if (suyo) suyo.paginaActual = antes.pagina;
        });
      return { resultado, deshacer, acabado: estaAcabado(libro) };
    });
  }

  function reponerActividad(datos, fecha, clave, anterior) {
    const suyas = datos.actividades[fecha] ?? [];
    const sitio = suyas.findIndex((una) => una.clave === clave);
    if (sitio < 0) return;
    const [{ modulo }] = suyas.splice(sitio, 1, ...(anterior ? [anterior] : []));
    corregirDia(datos, fecha, modulo);
  }

  /** Lo que se puede apuntar hoy en deporte, libros y proyectos, con lo que ya lleva cada uno. */
  function apuntesDe(datos) {
    const activo = (modulo) => datos.preferencias.modulos.includes(modulo);
    const minutosDe = (modulo, id) => {
      const actividad = actividadDe(datos, hoy(), modulo, id);
      return { hechos: minutosHechosDe(actividad), previstos: actividad.minutos };
    };
    return {
      deporte: !activo("deporte") ? [] : datos.deporte.map(({ id, ...deporte }) => ({ id, tipo: deporte.tipo, titulo: COLECCIONES.deporte.titulo(deporte), ...minutosDe("deporte", id) })),
      libros: !activo("libros")
        ? []
        : datos.libros
            .filter((libro) => libro.estado === "leyendo")
            .map(({ id, titulo, autor, foto = null, paginas, paginaActual, paginasTotales }) => ({
              id,
              titulo,
              autor,
              foto,
              paginas,
              paginaActual,
              paginasTotales,
              leidas: paginasLeidas(actividadDe(datos, hoy(), "libros", id)),
            })),
      proyectos: !activo("proyectos")
        ? []
        : datos.proyectos
            .filter((proyecto) => proyecto.estado === "en-marcha")
            .map(({ id, nombre, siguiente, minutos, objetivoId }) => {
              const objetivo = datos.objetivos.find((uno) => uno.id === objetivoId);
              const total = objetivo
                ? { hechosTotal: minutosHechos(datos, objetivo), minutosTotal: objetivo.minutos }
                : { hechosTotal: minutosDeProyecto(datos, id), minutosTotal: minutos };
              return { id, titulo: nombre, siguiente, ...minutosDe("proyectos", id), ...total };
            }),
    };
  }

  /** Montaña de un periodo, con lo que hay que contar respecto a la última vez que se vio. */
  function montanaDe(datos, periodo) {
    const objetivos = datos.objetivos.map((objetivo) => ({ ...objetivo, hechos: minutosHechos(datos, objetivo) }));
    const montana = calcularMontana(objetivos, periodo, hoy());
    return { ...montana, ...compararSubida(montana, datos.montana[periodo]) };
  }

  return {
    // --- Lo que muestra cada pantalla
    async cargarMenu() {
      return new Set(leer().preferencias.modulos);
    },

    async cargarDia() {
      const datos = leerAlDia();
      const fecha = hoy();
      const { modulos } = datos.preferencias;
      const pendientes = datos.tareas.filter((tarea) => tarea.fecha < fecha && !tarea.hecha);
      const sinSitio = pendientes.some((tarea) => !esDemasiadoLarga(datos, tarea)) && !datos.recolocacion.deshecho;
      const { falta } = repartir(datos, fecha);
      const noCaben = datos.objetivos
        .filter((objetivo) => falta.get(objetivo.id) && objetivo.fechaLimite >= fecha)
        .map(({ id, titulo, minutosSemana }) => ({ id, titulo, falta: falta.get(id), porSemana: minutosSemana > 0 }));
      const largas = new Set(pendientes.filter((tarea) => esDemasiadoLarga(datos, tarea)).map(({ id }) => id));
      const conTitulo = ({ id, partes }) => ({ titulo: datos.tareas.find((tarea) => tarea.id === id).titulo, partes });
      const movidas = cambiosVigentes(datos, "atraso").map(conTitulo);
      const aligerado = resumirAligerado(datos, fecha);
      const objetivoDe = (elemento) => ({
        ...elemento,
        objetivo: datos.objetivos.find((objetivo) => objetivo.id === elemento.objetivoId)?.titulo ?? null,
      });
      return {
        fecha,
        nombre: datos.preferencias.nombre,
        novedades: (datos.preferencias.novedades ?? []).filter((id) => modulos.includes(id)),
        frase: fraseDeHoy(datos),
        tarjetas: tarjetasDe(datos),
        apuntes: apuntesDe(datos),
        proyectosAparte: { ideas: contarProyectos(datos, "idea"), enPausa: contarProyectos(datos, "en-pausa") },
        proximoDeporte: proximoDeporte(datos, fecha),
        figura: datos.preferencias.figura,
        recordatorios: recordatoriosDeInicio(modulos.includes("renovaciones") ? datos.renovaciones : [], fecha, RECORDATORIOS_PROXIMOS),
        sinFecha: modulos.includes("renovaciones") ? datos.renovaciones.filter((una) => !una.hecha && !una.fecha).length : 0,
        guardados: modulos.includes("guardados") ? { ...sugerirGuardados(datos.guardados, fecha), total: datos.guardados.length } : null,
        compra: modulos.includes("compra") ? datos.compra : [],
        dinero: modulos.includes("dinero") && datos.dinero.tarjeta ? resumirDinero(datos, fecha) : null,
        tablero: modulos.includes("vision") ? tableroDe(datos, clavesDe(fecha).anual) : null,
        reposiciones: datos.suplementos.filter(({ reponer, avisado }) => reponer && avisado).map(({ nombre, quedan }) => ({ nombre, quedan })),
        montana: modulos.includes("vision") ? montanaDe(datos, "anual") : null,
        dias: modulos.includes("dias") ? resultadosHasta(datos, fecha) : null,
        libros: modulos.includes("libros") ? datos.libros : [],
        modulos: new Set(modulos),
        sinConfigurar: modulos.filter((id) => id !== "plan" && estaVacio(datos, id)),
        movidas,
        noCaben,
        aligerado: aligerado && { movidas: aligerado.cambios.map(conTitulo), objetivos: aligerado.objetivos },
        aligerar: modulos.includes("energia") ? puedeAligerar(datos, fecha) : null,
        citas: modulos.includes("calendario") ? ordenarCitas(datos.citas.filter((cita) => cita.fecha === fecha)) : [],
        energia: datos.energia[fecha] ?? null,
        tareas: datos.tareas.filter((tarea) => tarea.fecha === fecha).map((tarea) => ({ ...objetivoDe(tarea), aMedias: puedeQuedarAMedias(datos, tarea) })),
        pendientes: pendientes.map((tarea) => ({ ...tarea, larga: largas.has(tarea.id) })),
        // Solo si la app no ha encontrado sitio. `maximo`: horas al día con las que cabrían.
        sinSitio: sinSitio ? { maximo: maximoParaPendientes(datos, fecha) } : null,
        actividades: actividadesDe(datos, fecha),
        suplementos: rutinasDe(datos, fecha, "suplementos"),
        skincare: rutinasDe(datos, fecha, "skincare").map((paso) => ({ ...paso, ...(paso.porSemana ? { estaSemana: diasHechos(datos, paso.clave, fecha) } : {}) })),
        vasos: modulos.includes("agua") ? (datos.agua.dias[fecha] ?? null) : null,
      };
    },

    /** Citas, renovaciones y trabajo programado (tareas y objetivos) para el mes. */
    async cargarCalendario() {
      const datos = leerAlDia();
      const activo = (id) => datos.preferencias.modulos.includes(id);
      const programado = new Map();
      const anadir = (fecha, elementos) => {
        if (elementos.length) programado.set(fecha, [...(programado.get(fecha) ?? []), ...elementos]);
      };
      for (const { fecha, titulo, minutos, hecha } of datos.tareas) anadir(fecha, [{ titulo, minutos, hecha }]);
      // Hasta hoy, lo que quedó guardado; después, lo que dice el reparto.
      for (const fecha of Object.keys(datos.actividades)) {
        const bloques = actividadesDe(datos, fecha).filter((actividad) => actividad.objetivoId);
        anadir(fecha, bloques.map((bloque) => ({ titulo: bloque.titulo, minutos: minutosPrevistosDe(bloque), hecha: bloque.hecha })));
      }
      const reparto = repartir(datos, hoy());
      for (const fecha of reparto.porDia.keys()) if (fecha > hoy()) anadir(fecha, bloquesDe(datos, reparto, fecha));
      return {
        conCitas: activo("calendario"),
        citas: activo("calendario") ? datos.citas : [],
        renovaciones: activo("renovaciones") ? datos.renovaciones : [],
        programado,
      };
    },

    /** Los días de «Tus días», o null si el módulo está apagado. Ver `resultadosHasta`. */
    async cargarDias() {
      const datos = leerAlDia();
      return datos.preferencias.modulos.includes("dias") ? resultadosHasta(datos, hoy()) : null;
    },

    /** Montañas de Visión. Se apunta lo que se ha visto con `verMontana`. */
    async cargarMontanas() {
      const datos = leerAlDia();
      return { semestral: montanaDe(datos, "semestral"), anual: montanaDe(datos, "anual") };
    },

    async verMontana(periodo) {
      cambiar((datos) => {
        datos.montana[periodo] = apuntarSubida(montanaDe(datos, periodo), datos.montana[periodo]);
      });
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
      const datos = leerAlDia();
      const resumen = resumirEstadisticas(datos, hoy());
      const energia = resumirEnergia(datos, hoy());
      return resumen || energia ? { ...resumen, energia } : null;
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
      return {
        ...conAvance(datos, objetivo, reparto),
        proximas,
        dias,
        vencido: objetivo.fechaLimite < hoy(),
        proyecto: datos.proyectos.find((uno) => uno.objetivoId === id) ?? null,
        parado: estaParado(datos, id),
        opciones: calcularOpciones(datos, id, hoy()),
      };
    },

    async cargarPreferencias() {
      const datos = leer();
      const { maximoDiario, modulos, nombre, frases, cuandoNoDaTiempo } = datos.preferencias;
      return {
        maximoDiario,
        cuandoNoDaTiempo,
        nombre,
        frases,
        misFrases: datos.frases,
        modulos: new Set(modulos),
        tarjetas: tarjetasDe(datos),
        estaVacio: (id) => estaVacio(datos, id),
      };
    },

    async cargarAgua() {
      return { objetivo: leer().agua.objetivo };
    },

    // --- Listas: tareas, objetivos, citas y las de cada módulo
    async listar(coleccion) {
      const elementos = lista(leerAlDia(), coleccion);
      // Las tareas ya hechas de otros días no hace falta gestionarlas.
      if (coleccion === "tareas") return elementos.filter((tarea) => !tarea.hecha || tarea.fecha >= hoy());
      return elementos;
    },

    /** Crea un elemento nuevo o, si trae `id`, cambia el que ya existe. */
    async guardar(coleccion, elemento) {
      return cambiar((datos) => {
        let limpio = limpiar(coleccion, elemento);
        if (coleccion === "renovaciones") {
          const anterior = datos.renovaciones.find((renovacion) => renovacion.id === elemento.id);
          limpio = conDias(limpio, anterior);
          // Con otra fecha, una que ya estaba hecha vuelve a estar pendiente.
          if (!anterior) Object.assign(limpio, { hecha: false, historial: [] });
          else if (anterior.fecha !== limpio.fecha) {
            limpio.hecha = false;
            delete anterior.pospuesto;
          }
        }
        if (coleccion === "objetivos") {
          // Desde qué día cuentan las horas por semana, para no pedir la semana entera si ya ha empezado.
          const anterior = datos.objetivos.find((objetivo) => objetivo.id === elemento.id);
          const yaEra = anterior?.minutosSemana > 0;
          if (limpio.minutosSemana) limpio.semanalDesde = (yaEra && anterior.semanalDesde) || hoy();
        }
        if (elemento.id) {
          const guardado = buscar(datos, coleccion, elemento.id);
          if (coleccion === "citas" && guardado.fecha !== limpio.fecha) delete guardado.hecha; // Otro día, otra vez por hacer.
          if (coleccion === "proyectos") reanudar(datos, guardado, () => Object.assign(guardado, limpio));
          else Object.assign(guardado, limpio);
          if (coleccion === "objetivos") reintentar(datos);
          return elemento.id;
        }
        const nuevo = { id: crearId(), ...limpio, ...(coleccion === "tareas" ? { hecha: false } : {}) };
        lista(datos, coleccion).push(nuevo);
        return nuevo.id;
      });
    },

    async borrar(coleccion, id) {
      const foto = cambiar((datos) => {
        const borrado = lista(datos, coleccion).find((elemento) => elemento.id === id);
        datos[coleccion] = lista(datos, coleccion).filter((elemento) => elemento.id !== id);
        if (coleccion === "cuentas") quitarSaldos(datos, id);
        // Un guardado cuya cita se borra puede volver a pasarse al calendario.
        if (coleccion === "citas") for (const uno of datos.guardados) if (uno.citaId === id) delete uno.citaId;
        // Las tareas, el proyecto y las piezas del tablero de un objetivo borrado se quedan, sin objetivo.
        if (coleccion === "objetivos") {
          for (const proyecto of datos.proyectos) {
            if (proyecto.objetivoId !== id) continue;
            proyecto.objetivoId = null;
            if (borrado?.minutos) proyecto.minutos = borrado.minutos;
          }
          const piezas = Object.values(datos.tablero).flatMap((tablero) => tablero.piezas);
          for (const uno of [...datos.tareas, ...piezas]) if (uno.objetivoId === id) uno.objetivoId = null;
        }
        return borrado?.foto;
      });
      await album.borrarFoto(foto);
    },

    /** Crea un objetivo a partir de una pieza del tablero y los enlaza. */
    async convertirPieza(clave, id, objetivo) {
      return cambiar((datos) => {
        const pieza = datos.tablero[clave]?.piezas.find((una) => una.id === id);
        if (!pieza || pieza.objetivoId) throw new Error("Esta meta ya no está o ya es un objetivo.");
        pieza.objetivoId = anadirObjetivo(datos, objetivo);
        return pieza.objetivoId;
      });
    },

    /** Crea un objetivo a partir de un proyecto y los enlaza. */
    async convertirProyecto(id, objetivo) {
      return cambiar((datos) => {
        const proyecto = buscar(datos, "proyectos", id);
        if (proyecto.objetivoId) throw new Error("Este proyecto ya es un objetivo.");
        proyecto.objetivoId = anadirObjetivo(datos, objetivo);
        // Lo que ya se había apuntado en el proyecto cuenta para el objetivo.
        for (const actividad of Object.values(datos.actividades).flat()) {
          if (actividad.clave === `proyectos:${id}`) actividad.objetivoId = proyecto.objetivoId;
        }
        return proyecto.objetivoId;
      });
    },

    /**
     * Cambia el orden de dos elementos que se ven seguidos. Entre ellos puede haber otros que no se ven,
     * como los pasos de la otra rutina: se mueve el que no esté en las dos, para no cambiarla.
     */
    async intercambiar(coleccion, unId, otroId) {
      cambiar((datos) => {
        const elementos = lista(datos, coleccion);
        const [primero, segundo] = [unId, otroId].map((id) => elementos.indexOf(buscar(datos, coleccion, id))).sort((uno, otro) => uno - otro);
        const [desde, hasta] = elementos[segundo].momento === LAS_DOS ? [primero, segundo] : [segundo, primero];
        elementos.splice(hasta, 0, ...elementos.splice(desde, 1));
      });
    },

    // --- Lo que se marca cada día
    async marcarCita(id, hecha) {
      cambiar((datos) => {
        const cita = buscar(datos, "citas", id);
        if (hecha) cita.hecha = true;
        else delete cita.hecha;
      });
    },

    async marcarTarea(id, hecha) {
      cambiar((datos) => {
        const tarea = buscar(datos, "tareas", id);
        tarea.hecha = hecha;
        // Una tarea atrasada cuenta en el día en que se hace.
        if (hecha && tarea.fecha < hoy()) tarea.fecha = hoy();
      });
    },

    /** Guarda lo hecho y pasa el resto a otro día. Devuelve { partes, deshacer }. */
    async dejarAMedias(id, hechos) {
      return cambiar((datos) => {
        const { antes, partes } = dejarAMedias(datos, id, hechos, hoy(), crearId);
        const deshacer = async () =>
          cambiar((ahora) => {
            const nuevas = new Set(partes.map((parte) => parte.id));
            ahora.tareas = ahora.tareas.filter((tarea) => !nuevas.has(tarea.id)).map((tarea) => (tarea.id === id ? antes : tarea));
          });
        return { partes, deshacer };
      });
    },

    /** Permite partir una tarea que no cabe entera en ningún día, y le busca sitio. */
    async partirTarea(id) {
      cambiar((datos) => {
        buscar(datos, "tareas", id).modo = "partir";
        reintentar(datos);
      });
    },

    /** Pasa una tarea a hoy y da a hoy las horas que haga falta para que quepa. */
    async ampliarHoy(id) {
      return cambiar((datos) => {
        const tarea = buscar(datos, "tareas", id);
        const bloques = (repartir(datos, hoy()).porDia.get(hoy()) ?? []).reduce((suma, { minutos }) => suma + minutos, 0);
        const total = Math.min(1440, minutosOcupados(datos, hoy(), hoy()).get(hoy()) + bloques + tarea.minutos);
        tarea.fecha = hoy();
        datos.ampliados[hoy()] = Math.max(total, datos.preferencias.maximoDiario);
        return datos.ampliados[hoy()];
      });
    },

    async pasarAHoy(id) {
      cambiar((datos) => {
        buscar(datos, "tareas", id).fecha = hoy();
      });
    },

    /** Devuelve el id del libro si con esto se ha llegado a su última página, o null. */
    async marcarActividad(fecha, clave, hecha) {
      return cambiarDia(fecha, clave.startsWith("objetivo:") ? "vision" : clave.split(":")[0], (datos) => {
        const actividad = datos.actividades[fecha]?.find((una) => una.clave === clave);
        if (!actividad) throw new Error("Esa actividad ya no existe.");
        marcarActividad(datos, actividad, hecha);
        const libro = datos.libros.find(({ id }) => clave === `libros:${id}`);
        return hecha && libro && estaAcabado(libro) ? libro.id : null;
      });
    },

    /** Páginas leídas hoy de un libro, en total. */
    async apuntarPaginas(id, total) {
      return cambiarLectura(id, (datos, fecha) => apuntar(datos, fecha, "libros", id, total));
    },

    /** «Voy por la página…». `resultado`: cuántas cuentan como leídas hoy. */
    async irAPagina(id, pagina) {
      return cambiarLectura(id, (datos, fecha) => irAPagina(datos, fecha, id, pagina));
    },

    /** Da por hecho el siguiente paso de un proyecto y pone el próximo, que puede ir vacío. */
    async completarPaso(id, proximo) {
      const limpio = String(proximo).trim();
      return cambiar((datos) => {
        const proyecto = buscar(datos, "proyectos", id);
        const antes = structuredClone(proyecto);
        if (!proyecto.siguiente) throw new Error("No hay ningún paso que marcar.");
        limpiar("proyectos", { ...proyecto, siguiente: limpio });
        proyecto.pasos = [...(proyecto.pasos ?? []), { texto: proyecto.siguiente, fecha: hoy() }];
        proyecto.siguiente = limpio;
        return async () => cambiar((ahora) => Object.assign(buscar(ahora, "proyectos", id), { siguiente: antes.siguiente, pasos: antes.pasos ?? [] }));
      });
    },

    async ponerSiguientePaso(id, siguiente) {
      cambiar((datos) => {
        const proyecto = buscar(datos, "proyectos", id);
        proyecto.siguiente = limpiar("proyectos", { ...proyecto, siguiente }).siguiente;
      });
    },

    /**
     * Apunta el total de hoy: minutos de deporte o de un proyecto.
     * Devuelve una función que lo deja como estaba.
     */
    async apuntar(modulo, id, total) {
      leerAlDia();
      const fecha = hoy();
      return cambiar((datos) => {
        const { clave } = actividadDe(datos, fecha, modulo, id);
        const anterior = structuredClone(datos.actividades[fecha]?.find((una) => una.clave === clave));
        apuntar(datos, fecha, modulo, id, total);
        return async () => cambiar((ahora) => reponerActividad(ahora, fecha, clave, anterior));
      });
    },

    /**
     * Marca o desmarca varias rutinas a la vez y devuelve la hora guardada de cada una.
     * Las que ya estaban marcadas (por ejemplo, en otra pestaña) conservan su primera hora.
     */
    async marcarRutinas(fecha, claves, hecha) {
      return cambiarDia(fecha, claves[0].split(":")[0], (datos) =>
        claves.map((clave) => {
          const rutina = datos.rutinas[fecha]?.find((una) => una.clave === clave);
          if (!rutina) throw new Error("Eso ya no está en la lista de hoy.");
          ponerHora(datos, rutina, hecha ? (rutina.hora ?? aHora(ahora())) : null);
          return rutina.hora;
        }),
      );
    },

    /** Deja las rutinas con las horas indicadas: { clave: hora o null }. Sirve para deshacer. */
    async ponerRutinas(fecha, horas) {
      cambiarDia(fecha, Object.keys(horas)[0].split(":")[0], (datos) => {
        for (const rutina of datos.rutinas[fecha] ?? []) {
          if (Object.hasOwn(horas, rutina.clave)) ponerHora(datos, rutina, horas[rutina.clave]);
        }
      });
    },

    /** Suma al bote las tomas que trae uno nuevo. */
    async reponerSuplemento(id, tomas) {
      cambiar((datos) => {
        const suplemento = buscar(datos, "suplementos", id);
        suplemento.quedan = limpiar("suplementos", { ...suplemento, quedan: suplemento.quedan + tomas }).quedan;
      });
    },

    /** `nivel` null la deja sin marcar. */
    async guardarEnergia(fecha, nivel) {
      if (![1, 2, 3, 4, 5, null].includes(nivel)) throw new Error("La energía va del 1 al 5.");
      cambiar((datos) => {
        if (nivel) datos.energia[fecha] = nivel;
        else delete datos.energia[fecha];
      });
    },

    /** Color de un día elegido a mano. Con null, vuelve al automático. */
    async guardarAnimo(fecha, valor) {
      if (valor !== null && !esAnimo(valor)) throw new Error("Color no válido.");
      if (!esEditable(fecha, hoy())) throw new Error("Solo se pueden cambiar hoy y los siete días anteriores.");
      cambiar((datos) => {
        if (valor) datos.animo[fecha] = valor;
        else delete datos.animo[fecha];
      });
    },

    /** Llena o vacía un vaso. `indice` empieza en 0. */
    async marcarVaso(fecha, indice, lleno) {
      cambiarDia(fecha, "agua", (datos) => {
        const vasos = datos.agua.dias[fecha];
        if (vasos?.[indice] === undefined) throw new Error("Ese vaso ya no existe.");
        vasos[indice] = lleno;
      });
    },

    /** Llena el siguiente vaso vacío y devuelve cuál, o null si ya están todos. */
    async sumarVaso(fecha) {
      return cambiarDia(fecha, "agua", (datos) => {
        const vasos = datos.agua.dias[fecha] ?? [];
        if (contarVasos(vasos) === vasos.length) return null;
        const indice = vasos.indexOf(false);
        vasos[indice] = true;
        return indice;
      });
    },

    /** Vacía el último vaso lleno y devuelve cuál, o null si no hay ninguno. */
    async quitarVaso(fecha) {
      return cambiarDia(fecha, "agua", (datos) => {
        const vasos = datos.agua.dias[fecha] ?? [];
        const indice = vasos.lastIndexOf(true);
        if (indice < 0) return null;
        vasos[indice] = false;
        return indice;
      });
    },

    async guardarObjetivoAgua(vasos) {
      if (!esObjetivoAgua(vasos)) throw new Error("Objetivo de vasos no válido.");
      cambiar((datos) => {
        datos.agua.objetivo = vasos;
        ponerAguaAlDia(datos, hoy());
      });
    },

    // --- Recordatorios
    /** Marca como hecha. `proxima`, { fecha, fin }, es la siguiente ya confirmada, o null. */
    async renovar(id, proxima = null) {
      cambiar((datos) => {
        const renovacion = buscar(datos, "renovaciones", id);
        if (renovacion.hecha) throw new Error("Ya estaba hecha.");
        // Se comprueba igual que en el formulario.
        if (proxima) limpiar("renovaciones", { ...renovacion, ...proxima });
        marcarHecha(renovacion, hoy(), proxima);
      });
    },

    /** No sale en Inicio hasta `fecha`. Su fecha no cambia. Con null, vuelve a salir. */
    async posponer(id, fecha) {
      if (fecha !== null && (!esClave(fecha) || fecha <= hoy())) throw new Error("Elige un día a partir de mañana.");
      cambiar((datos) => {
        const renovacion = buscar(datos, "renovaciones", id);
        if (fecha) renovacion.pospuesto = fecha;
        else delete renovacion.pospuesto;
      });
    },

    async anadirCita(cita) {
      return cambiar((datos) => anadirCita(datos, cita));
    },

    // --- Guardados y lista de la compra
    async marcarVisitado(id, visitado) {
      cambiar((datos) => {
        buscar(datos, "guardados", id).visitado = visitado;
      });
    },

    /** «Me apetece»: crea su cita. Se recuerda cuál es, para no ofrecerlo dos veces. */
    async pasarACalendario(id, cita) {
      return cambiar((datos) => {
        const guardado = buscar(datos, "guardados", id);
        guardado.citaId = anadirCita(datos, cita);
        return guardado.citaId;
      });
    },

    async ponerCompra(id, estado) {
      if (!ESTADOS_COMPRA.some((uno) => uno.id === estado)) throw new Error("Estado no válido.");
      cambiar((datos) => {
        buscar(datos, "compra", id).estado = estado;
      });
    },

    /** Añade un producto que falta. Si ya estaba, solo cambia su estado. Devuelve cómo deshacerlo. */
    async anadirCompra(nombre) {
      return cambiar((datos) => {
        const nuevo = limpiar("compra", { nombre, estado: "falta" });
        const igual = datos.compra.find((uno) => uno.nombre.toLocaleLowerCase("es") === nuevo.nombre.toLocaleLowerCase("es"));
        const { id, estado } = igual ?? { id: crearId() };
        if (igual) igual.estado = "falta";
        else datos.compra.push({ id, ...nuevo });
        return async () => (igual ? this.ponerCompra(id, estado) : this.borrar("compra", id));
      });
    },

    async deshacerRenovacion(id) {
      cambiar((datos) => {
        const renovacion = buscar(datos, "renovaciones", id);
        const dia = renovacion.historial.at(-1)?.hecha;
        deshacerHecha(renovacion);
        corregirDia(datos, dia, "renovaciones");
      });
    },

    // --- Objetivos
    /** Marca un objetivo como conseguido, o lo contrario. Conseguido, ya no se reparten sus horas. */
    async marcarObjetivo(id, conseguido) {
      cambiar((datos) => {
        const objetivo = buscar(datos, "objetivos", id);
        objetivo.conseguido = conseguido;
        if (!conseguido && objetivo.minutosSemana) objetivo.semanalDesde = hoy();
      });
    },

    /**
     * Vuelve a poner en marcha un objetivo conseguido. Si ya tenía todas sus horas, `mas` son los
     * minutos que hacen falta ahora. Devuelve cómo deshacerlo.
     */
    async reanudarObjetivo(id, mas = 0) {
      return cambiar((datos) => {
        const objetivo = buscar(datos, "objetivos", id);
        const { conseguido = false, minutos } = objetivo;
        const hechos = minutosHechos(datos, objetivo);
        objetivo.conseguido = false;
        if (minutos && hechos >= minutos) {
          if (!Number.isInteger(mas) || mas < 1) throw new Error("Pon cuántas horas más hacen falta.");
          objetivo.minutos = limpiar("objetivos", { ...objetivo, minutos: hechos + mas }).minutos;
        }
        if (objetivo.minutosSemana) objetivo.semanalDesde = hoy();
        return async () => cambiar((ahora) => Object.assign(buscar(ahora, "objetivos", id), { conseguido, minutos }));
      });
    },

    // --- Recolocación
    async deshacerMovidas() {
      cambiar(deshacerRecolocacion);
    },

    /** Cierra el aviso. Las tareas se quedan donde están. */
    async aceptarMovidas() {
      cambiar((datos) => olvidarCambios(datos, "atraso"));
    },

    /** Pasa a otros días lo exigente de hoy que quepa sin retrasar ningún objetivo. */
    async aligerarDia() {
      const nuevos = aligerar(leerAlDia(), hoy(), crearId);
      if (!nuevos) throw new Error("No hay nada que se pueda mover.");
      persistencia.escribir(nuevos);
    },

    async deshacerAligerado() {
      cambiar(deshacerAligerar);
    },

    async aceptarAligerado() {
      cambiar((datos) => {
        olvidarCambios(datos, "energia");
        datos.aligerado.visto = true;
      });
    },

    /** Aplica una de las opciones de `cargarObjetivo`, si sigue siendo la misma. */
    async elegirOpcion(id, opcion) {
      const datos = leer();
      const texto = JSON.stringify(opcion);
      if (!calcularOpciones(datos, id, hoy()).some((una) => JSON.stringify(una) === texto)) {
        throw new Error("Esa opción ya no sirve.");
      }
      const nuevos = aplicarOpcion(datos, opcion);
      reintentar(nuevos);
      persistencia.escribir(nuevos);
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

    /** Cierra el aviso de los módulos encendidos al actualizar. */
    async aceptarNovedades() {
      cambiar(({ preferencias }) => {
        preferencias.novedades = [];
      });
    },

    /** Qué hacer con las tareas que no da tiempo a hacer: "partir" o "completa". */
    async elegirCuandoNoDaTiempo(modo) {
      if (!MODOS_TAREA.some(({ id }) => id === modo)) throw new Error("Opción no válida.");
      cambiar((datos) => {
        datos.preferencias.cuandoNoDaTiempo = modo;
        reintentar(datos);
      });
    },

    async guardarNombre(nombre) {
      const limpio = String(nombre).trim();
      if (limpio.length > 40) throw new Error("El nombre es demasiado largo.");
      cambiar(({ preferencias }) => {
        preferencias.nombre = limpio;
      });
    },

    /** El dibujo de la tarjeta de Deporte: "mujer", "hombre" o "ninguna". */
    async elegirFigura(figura) {
      if (!esFigura(figura)) throw new Error("Opción no válida.");
      cambiar(({ preferencias }) => {
        preferencias.figura = figura;
      });
    },

    /** De dónde salen las frases del día: "todas", "cauce", "mias" o "ninguna". */
    async elegirFrases(origen) {
      if (!ORIGENES_FRASES.includes(origen)) throw new Error("Opción no válida.");
      cambiar(({ preferencias }) => {
        preferencias.frases = origen;
      });
    },

    /** Intercambia dos tarjetas de «De un vistazo». */
    async moverTarjeta(id, otroId) {
      cambiar((datos) => {
        const tarjetas = tarjetasDe(datos);
        const uno = tarjetas.indexOf(id);
        const otro = tarjetas.indexOf(otroId);
        if (uno < 0 || otro < 0) throw new Error("Esa tarjeta ya no está.");
        [tarjetas[uno], tarjetas[otro]] = [tarjetas[otro], tarjetas[uno]];
        // Las de módulos apagados conservan su sitio al final.
        const { preferencias } = datos;
        preferencias.orden = [...tarjetas, ...preferencias.orden.filter((una) => !tarjetas.includes(una))];
      });
    },

    async guardarMaximoDiario(minutos) {
      if (!Number.isInteger(minutos) || minutos < 30 || minutos > 1440) throw new Error("Máximo diario no válido.");
      cambiar((datos) => {
        datos.preferencias.maximoDiario = minutos;
        reintentar(datos);
      });
    },

    // --- «Mi dinero»
    ...dinero,

    // --- Fotos, tablero y copias
    ...album,

    /** Comprueba una copia sin guardar nada y dice qué contiene. */
    async revisarCopia(texto) {
      const { tareas, objetivos } = leerCopia(texto, crearDatosVacios());
      return { tareas: tareas.length, objetivos: objetivos.length, fotos: Object.keys(JSON.parse(texto).fotos ?? {}).length };
    },

    /** Sustituye todos los datos por los de la copia. Devuelve cuántas fotos no se han podido guardar. */
    async restaurar(texto) {
      const nuevos = leerCopia(texto, crearDatosVacios());
      const { preferencias } = nuevos;
      let antes = null;
      try {
        antes = leer().preferencias;
      } catch {
        // Si lo que había está dañado, manda la copia.
      }
      // Los módulos nuevos se encienden una vez por navegador: con una copia antigua se respeta lo elegido aquí.
      if (JSON.parse(texto).version !== VERSION && antes?.novedades) {
        const encendidos = preferencias.novedades.filter((id) => !antes.modulos.includes(id));
        preferencias.modulos = preferencias.modulos.filter((id) => !encendidos.includes(id));
        preferencias.novedades = antes.novedades;
      }
      persistencia.escribir(nuevos);
      return album.restaurarFotos(texto);
    },
  };
}
