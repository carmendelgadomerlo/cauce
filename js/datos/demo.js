// Datos de la demo. Todo es inventado y vive en memoria: nunca se guarda.
import { aClave, diaSemana, limitesSemana, sumarDias } from "../plan/fechas.js";
import { conDias, sumarMeses } from "../plan/renovaciones.js";
import { rutinasPrevistas } from "../plan/rutinas.js";
import { clavesDe } from "../plan/tablero.js";
import { crearDatosVacios } from "./almacen.js";

/** Guarda en memoria. Da copias para que nadie cambie los datos por accidente. */
export function crearPersistenciaMemoria(inicial) {
  let datos = structuredClone(inicial);
  return {
    leer: () => structuredClone(datos),
    escribir: (nuevos) => {
      datos = structuredClone(nuevos);
    },
  };
}

export function crearDatosDemo(ahora = new Date()) {
  const hoy = aClave(ahora);
  const dentroDe = (dias) => sumarDias(hoy, dias);
  const { lunes } = limitesSemana(hoy);

  let numero = 0;
  const tarea = (titulo, minutos, fecha, objetivoId = null, hecha = false) => ({
    id: `demo-tarea-${(numero += 1)}`,
    titulo,
    minutos,
    fecha,
    objetivoId,
    modo: "",
    exigente: objetivoId === "ingles",
    hecha,
  });

  const tareas = [
    tarea("Repasar el tema 4", 90, hoy, "ingles", true),
    tarea("Editar las fotos del mercado", 60, hoy, "fotos"),
    tarea("Llamar a la biblioteca", 15, hoy),
    tarea("Regar las plantas", 0, hoy),
    // Sin hacer: el almacén las recoloca al abrir la demo.
    tarea("Ordenar los apuntes", 30, dentroDe(-1), "ingles"),
    tarea("Arreglar la bicicleta", 60, dentroDe(-2)),
    tarea("Repasar el tema 5", 90, dentroDe(1), "ingles"),
    tarea("Practicar la escucha", 120, dentroDe(2), "ingles"),
    tarea("Elegir las diez mejores fotos", 60, dentroDe(2), "fotos"),
    tarea("Hacer un examen de prueba", 150, dentroDe(4), "ingles"),
    tarea("Pedir precio a la imprenta", 30, dentroDe(5), "fotos"),
  ];
  // Días ya pasados de esta semana.
  for (let dia = lunes; dia < hoy; dia = sumarDias(dia, 1)) {
    tareas.push(tarea("Hacer ejercicios de gramática", 60, dia, "ingles", true));
  }

  // Lo ya hecho de cada objetivo en semanas anteriores.
  for (let semana = 1; semana <= 10; semana += 1) {
    tareas.push(tarea("Clase de inglés", 120, dentroDe(-7 * semana), "ingles", true));
    if (semana <= 6) tareas.push(tarea("Revelar y ordenar fotos", 90, dentroDe(-7 * semana - 1), "fotos", true));
    if (semana <= 3) tareas.push(tarea("Leer en el parque", 180, dentroDe(-7 * semana - 2), "novelas", true));
  }

  // Un año de deporte y lectura para las estadísticas, con días mejores y peores.
  const esFlojo = (dias) => dias % 9 === 0;
  const actividades = {};
  for (let dias = 1; dias <= 365; dias += 1) {
    const caminar = { clave: "deporte:caminar", modulo: "deporte", titulo: "Otros · Caminar por el parque", minutos: 45 };
    const leer = { clave: "libros:faro", modulo: "libros", titulo: "Leer 20 páginas de «El faro de papel»", minutos: 0, paginas: 20 };
    actividades[dentroDe(-dias)] = [
      { ...caminar, hecha: dias % 3 !== 0 && !esFlojo(dias) },
      { ...leer, hecha: (dias * 7) % 5 !== 0 && !esFlojo(dias) },
    ];
    // Un rato en el huerto cada cuatro días, el último mes.
    if (dias <= 28 && dias % 4 === 0) {
      actividades[dentroDe(-dias)].push({ clave: "proyectos:huerto", modulo: "proyectos", titulo: "Huerto en la terraza", minutos: 0, apuntado: 30, hecha: true });
    }
  }

  // Vasos de agua: hoy va por la mitad.
  const vasosDeAgua = { [hoy]: [true, true, true, false, false, false] };
  for (let dias = 1; dias <= 365; dias += 1) {
    const llenos = esFlojo(dias) ? 1 : 3 + ((dias * 5) % 4);
    vasosDeAgua[dentroDe(-dias)] = Array.from({ length: 6 }, (_, indice) => indice < llenos);
  }

  // Ocho semanas de energía, con los martes más altos y los viernes más bajos. Hoy, sin marcar.
  const energia = {};
  for (let dias = 1; dias <= 56; dias += 1) {
    const clave = dentroDe(-dias);
    energia[clave] = { 2: 4, 5: 2 }[diaSemana(clave)] ?? 3;
    if (dias % 4 === 0) energia[clave] += 1;
  }

  // «Tus días» se colorea solo con lo de arriba. Un día está cambiado a mano.
  const animo = { [dentroDe(-3)]: "genial" };

  const renovacion = (datos) =>
    conDias({ fin: null, repeticion: "no", anios: 0, antelacion: "7", importe: 0, nota: "", hecha: false, historial: [], ...datos });
  const cuota = dentroDe(4);
  const renovaciones = [
    renovacion({ id: "taller", nombre: "Pedir cita en el taller de bicis", categoria: "cita", fecha: null }),
    renovacion({ id: "seguro", nombre: "Seguro del coche", categoria: "seguros", fecha: dentroDe(13), repeticion: "12", antelacion: "30" }),
    renovacion({ id: "natacion", nombre: "Matrícula de natación", categoria: "ninos", fecha: dentroDe(19), fin: dentroDe(33), antelacion: "7" }),
    renovacion({ id: "documento", nombre: "Renovar el DNI", categoria: "documentos", fecha: dentroDe(63), repeticion: "anios", anios: 10, antelacion: "60" }),
    renovacion({ id: "luz", nombre: "Recibo de la luz", categoria: "facturas", fecha: dentroDe(21), repeticion: "1", importe: 4800 }),
    {
      ...renovacion({ id: "musica", nombre: "Música sin anuncios", categoria: "suscripciones", fecha: sumarMeses(cuota, 1), repeticion: "1", importe: 999 }),
      historial: [{ ...conDias({ fecha: cuota, fin: null }), hecha: dentroDe(-1) }],
    },
  ];

  // Suplementos con nombres inventados. Los de hoy los prepara el almacén.
  const suplemento = { dias: [1, 2, 3, 4, 5, 6, 7], reponer: false, quedan: 0, antelacion: "7" };
  const toma = (id, momento, hora = null) => ({ id, momento, hora });
  const suplementos = [
    { ...suplemento, id: "capsula", nombre: "Cápsula de ejemplo", tomas: [toma("1", "manana"), toma("2", "noche", "21:30")], nota: "Con comida" },
    { ...suplemento, id: "sobre", nombre: "Sobre de ejemplo", tomas: [toma("1", "mediodia")], nota: "", reponer: true, quedan: 40 },
  ];
  const paso = (datos) => ({ producto: "", aparato: "", modo: "", momento: "noche", frecuencia: "diaria", dias: [1, 2, 3, 4, 5, 6, 7], veces: 0, ...datos });
  const skincare = [
    paso({ id: "limpieza", nombre: "Limpieza", producto: "Gel de ejemplo", momento: "ambas" }),
    paso({ id: "crema", nombre: "Hidratación", producto: "Crema de ejemplo", momento: "manana" }),
    paso({ id: "luz", nombre: "Luz", producto: "Gel conductor de ejemplo", aparato: "Aparato de ejemplo", modo: "Luz azul", frecuencia: "semana", veces: 2 }),
    paso({ id: "mascarilla", nombre: "Mascarilla", producto: "Mascarilla de ejemplo", frecuencia: "dias", dias: [3, 7] }),
  ];

  // «Mi dinero», puesto al día una vez al mes. Las cifras no son de nadie.
  const cuenta = (id, nombre, tipo, aportado = null, nota = "") => ({ id, nombre, tipo, aportado, nota, cerrada: null });
  const cuentas = [
    cuenta("diario", "Cuenta del día a día", "cuentas"),
    cuenta("viajes", "Hucha de viajes", "cuentas", null, "Para los fiordos"),
    cuenta("fondo", "Fondo de ejemplo", "inversion", 150_000),
    cuenta("monedas", "Monedas de ejemplo", "cripto", 40_000),
    cuenta("prestamo", "Préstamo de la bici", "deuda"),
  ];
  const saldos = {};
  for (let meses = 14; meses >= 0; meses -= 1) {
    const dia = sumarDias(sumarMeses(hoy, -meses), -6);
    const pasados = 14 - meses;
    const vaiven = [0, 90, -60, 140, 30, -110, 70][pasados % 7] * 100;
    saldos[dia] = {
      diario: { saldo: 91_500 + vaiven, movimiento: 0 },
      viajes: { saldo: 20_000 + pasados * 6_500, movimiento: 0 },
      fondo: { saldo: 150_000 + pasados * 5_300 + Math.round(vaiven * 0.8), movimiento: pasados ? 5_000 : 0 },
      // Una cuenta que empezó más tarde.
      ...(meses <= 5 ? { monedas: { saldo: 40_000 - (5 - meses) * 1_450 - Math.round(vaiven * 0.3), movimiento: 0 } } : {}),
      prestamo: { saldo: Math.max(0, 60_000 - pasados * 3_500), movimiento: 0 },
    };
  }

  const libro = (datos) => ({ autor: "", estado: "pendiente", paginasTotales: 0, paginaActual: 0, paginas: 0, ...datos });

  const meta = (id, dibujo, etiqueta, texto, objetivoId = null) => ({ id, tipo: "foto", texto, etiqueta, foto: `meta-${dibujo}`, objetivoId });
  const frase = (id, texto, fondo = null) => ({ id, tipo: "texto", texto, etiqueta: "", foto: fondo, objetivoId: null });
  const claves = clavesDe(hoy);

  const datos = {
    ...crearDatosVacios(),
    preferencias: {
      ...crearDatosVacios().preferencias,
      nombre: "Lucía",
      figura: "mujer",
      maximoDiario: 300,
      modulos: ["plan", "vision", "energia", "agua", "suplementos", "skincare", "deporte", "proyectos", "libros", "renovaciones", "dias", "guardados", "calendario", "dinero", "compra", "estadisticas"],
      orden: ["energia", "agua", "deporte", "suplementos", "skincare", "libros", "proyectos", "compra"],
    },
    tareas,
    objetivos: [
      { id: "novelas", titulo: "Leer tres novelas", periodo: "mensual", fechaLimite: dentroDe(21), minutos: 1080, minutosSemana: 0, prioridad: "baja", exigente: false },
      { id: "ingles", titulo: "Aprobar el examen de inglés", periodo: "semestral", fechaLimite: dentroDe(70), minutos: 3600, minutosSemana: 0, prioridad: "alta", exigente: true },
      { id: "fotos", titulo: "Preparar una exposición de fotos del barrio", periodo: "anual", fechaLimite: dentroDe(200), minutos: 0, minutosSemana: 180, semanalDesde: dentroDe(-60), prioridad: "media", exigente: false },
      { id: "nadar", titulo: "Nadar a crol sin parar", periodo: "anual", fechaLimite: dentroDe(40), minutos: 0, minutosSemana: 0, prioridad: "media", exigente: false, conseguido: true },
      { id: "armario", titulo: "Vaciar el trastero", periodo: "semestral", fechaLimite: dentroDe(30), minutos: 0, minutosSemana: 0, prioridad: "baja", exigente: false, conseguido: true },
    ],
    deporte: [{ id: "caminar", tipo: "otros", nota: "Caminar por el parque", dias: [1, 2, 3, 4, 5, 6, 7], minutos: 45 }],
    proyectos: [
      { id: "huerto", nombre: "Huerto en la terraza", estado: "en-marcha", siguiente: "Medir las macetas", minutos: 600, pasos: [{ texto: "Elegir qué plantar", fecha: dentroDe(-9) }] },
      { id: "expo", nombre: "Exposición de fotos", estado: "en-marcha", siguiente: "Elegir los marcos", minutos: 0, objetivoId: "fotos" },
      { id: "recetas", nombre: "Cuaderno de recetas", estado: "idea", siguiente: "", minutos: 0 },
    ],
    libros: [
      libro({ id: "faro", titulo: "El faro de papel", autor: "Inés Robledal", estado: "leyendo", paginasTotales: 320, paginaActual: 140, paginas: 20 }),
      libro({ id: "tren", titulo: "Trenes de madrugada", autor: "Bruno Salcedal", estado: "leyendo", paginaActual: 35 }),
      libro({ id: "agua", titulo: "La casa del agua", autor: "Marta Olivar", paginasTotales: 210 }),
      libro({ id: "mapas", titulo: "Mapas para volver" }),
      libro({ id: "oslo", titulo: "Un verano en Oslo", autor: "Teo Barranco", estado: "leido", paginasTotales: 260, paginaActual: 260 }),
      libro({ id: "cartas", titulo: "Cartas sin sello", autor: "Inés Robledal", estado: "leido" }),
      libro({ id: "jardin", titulo: "Pequeño manual de jardines imposibles", estado: "leido", paginasTotales: 180, paginaActual: 180 }),
    ],
    renovaciones,
    cuentas,
    saldos,
    guardados: [
      { id: "mirador", enlace: "https://example.com/mirador", titulo: "Mirador del bosque", tipo: "sitio", zona: "Sierra inventada", estaciones: ["otono", "invierno"], fecha: null, lugar: "" },
      { id: "cala", enlace: "https://example.com/cala", titulo: "Cala de las barcas", tipo: "sitio", zona: "Costa inventada", estaciones: ["primavera", "verano"], fecha: null, lugar: "" },
      { id: "mercado", enlace: "https://example.com/mercado", titulo: "Mercado de artesanía", tipo: "plan", zona: "", estaciones: [], fecha: dentroDe(3), lugar: "Plaza Mayor" },
    ],
    compra: [
      { id: "pan", nombre: "Pan", estado: "falta" },
      { id: "cafe", nombre: "Café", estado: "acaba" },
      { id: "arroz", nombre: "Arroz", estado: "hay" },
    ],
    tablero: {
      [claves.anual]: {
        semilla: 0,
        piezas: [
          meta("p1", "crear", "mi exposición", "Mi exposición de fotos", "fotos"),
          meta("p2", "idiomas", "idiomas", "Hablar inglés sin miedo", "ingles"),
          meta("p3", "playa", "nadar", "Nadar a crol sin parar", "nadar"),
          meta("p4", "huerto", "huerto", "Comer tomates de mi terraza"),
          frase("p5", "Más tardes al aire libre", "cuadro-10"),
          meta("p6", "viaje", "viajar", "Ver los fiordos en tren"),
        ],
      },
      [claves.semestral]: { semilla: 1, piezas: [meta("s1", "leer-mujer", "leer", "Leer tres novelas", "novelas"), meta("s2", "calma-mujer", "calma", "Domingos sin prisa"), frase("s3", "Con calma")] },
    },
    animo,
    citas: [
      { id: "cita-0", titulo: "Revisión del dentista", fecha: hoy, hora: "10:30", tipo: "medico", nota: "" },
      { id: "cita-1", titulo: "Taller de cerámica", fecha: hoy, hora: "18:00", tipo: "otro", nota: "Llevar delantal" },
      { id: "cita-2", titulo: "Comida familiar", fecha: dentroDe(2), hora: null, tipo: "familia", nota: "" },
      { id: "cita-3", titulo: "Revisión de la vista", fecha: dentroDe(6), hora: "10:15", tipo: "medico", nota: "" },
      { id: "cita-4", titulo: "Reunión de equipo", fecha: dentroDe(6), hora: "09:00", tipo: "trabajo", nota: "" },
      { id: "cita-5", titulo: "Visita al museo", fecha: dentroDe(-4), hora: "11:30", tipo: "otro", nota: "" },
    ],
    suplementos,
    skincare,
    actividades,
    energia,
    agua: { objetivo: 6, dias: vasosDeAgua },
  };

  // Un año de suplementos y skincare, con algún olvido.
  // Del más antiguo al más reciente: lo que va por semana depende de los días anteriores.
  for (let dias = 365; dias >= 1; dias -= 1) {
    const clave = dentroDe(-dias);
    datos.rutinas[clave] = rutinasPrevistas(datos, clave).map((rutina, indice) => ({
      ...rutina,
      hora: (dias + indice) % 4 === 0 || (esFlojo(dias) && indice) ? null : rutina.momento === "manana" ? "08:30" : "22:15",
    }));
  }
  return datos;
}
