// «Mi dinero»: cuentas con su saldo apuntado a mano. Sin DOM ni red. Todo va en céntimos enteros.
// - `cuentas`: { id, nombre, tipo, aportado, nota, cerrada }. `cerrada` es el día en que dejó de contar, o null.
// - `saldos`: { "2027-01-05": { [id de la cuenta]: { saldo, movimiento } } }. Un saldo vale hasta el siguiente.
// - `movimiento`: lo metido (o sacado, en negativo) al poner al día. Lo aportado es `aportado` más todos los
//   movimientos: así se puede corregir o borrar un día sin descuadrar nada.
// - Una deuda resta.
import { sumarMeses } from "./renovaciones.js";

export const DEUDA = "deuda";
export const SALDO_MAXIMO = 10_000_000_000; // 100 millones de euros.
export const DIAS_VIGENTE = 45; // A partir de aquí se dice de cuándo son las cifras.
export const RECORDATORIO = "Poner al día mi dinero";

export const esCentimos = (valor, minimo = 0) => Number.isInteger(valor) && valor >= minimo && valor <= SALDO_MAXIMO;

const formato = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", useGrouping: "always" });

/** 150050 → «1.500,50 €». Con `signo`, también lleva el «+». */
export function formatearEuros(centimos, signo = false) {
  const texto = formato.format(Math.abs(centimos) / 100);
  return centimos < 0 ? `−${texto}` : signo && centimos > 0 ? `+${texto}` : texto;
}

/** Como se escribe en un campo: 150050 → «1500,50». */
export const escribirEuros = (centimos) =>
  `${centimos < 0 ? "-" : ""}${Math.floor(Math.abs(centimos) / 100)},${String(Math.abs(centimos) % 100).padStart(2, "0")}`;

const MAL = "Escribe un importe, como 1.500,50.";
const DECIMALES = "Pon como mucho dos decimales.";
const sonMiles = (texto, separador) => new RegExp(`^[1-9]\\d{0,2}(\\${separador}\\d{3})+$`).test(texto);

/**
 * Lee un importe escrito a mano. Devuelve { centimos }, con null si está vacío; { opciones }, si se puede
 * entender de dos formas y hay que preguntar, o { fallo }, con el texto que explica qué pasa.
 */
export function leerImporte(valor, { conSigno = false } = {}) {
  let texto = String(valor ?? "").normalize("NFKC").replace(/€|\beuros?\b|\beur\b/gi, "").trim();
  if (!texto) return { centimos: null };
  let signo = 1;
  if (/^[-−–]/.test(texto)) {
    if (!conSigno) return { fallo: "Escríbelo sin signo. Si es algo que debes, usa una cuenta de tipo Deuda." };
    signo = -1;
    texto = texto.slice(1).trim();
  }
  // Los espacios solo valen para separar los miles.
  if (/\s/.test(texto)) {
    if (!/^[1-9]\d{0,2}(\s\d{3})+([.,]\d{1,2})?$/.test(texto)) return { fallo: MAL };
    texto = texto.replace(/\s/g, "");
    if (!/[.,]/.test(texto)) return terminar(texto, "", signo);
    return terminar(...texto.split(/[.,]/), signo);
  }
  if (!/^[\d.,]+$/.test(texto) || !/\d$/.test(texto)) return { fallo: MAL };

  const separadores = texto.match(/[.,]/g) ?? [];
  if (!separadores.length) return terminar(texto, "", signo);
  const ultimo = separadores.at(-1);
  const sitio = texto.lastIndexOf(ultimo);
  const [antes, despues] = [texto.slice(0, sitio), texto.slice(sitio + 1)];

  if (new Set(separadores).size === 2) {
    // El último es el de los decimales; el otro, el de los miles.
    if (!sonMiles(antes, separadores[0])) return { fallo: MAL };
    return despues.length > 2 ? { fallo: DECIMALES } : terminar(antes.replace(/[.,]/g, ""), despues, signo);
  }
  if (separadores.length > 1) return sonMiles(texto, ultimo) ? terminar(texto.replace(/[.,]/g, ""), "", signo) : { fallo: MAL };
  if (despues.length <= 2) return terminar(antes || "0", despues, signo);
  if (!sonMiles(texto, ultimo)) return { fallo: DECIMALES };
  // «1.500» pueden ser mil quinientos o uno y medio. «1.505» solo puede ser lo primero, pero con coma se pregunta.
  const enMiles = terminar(antes + despues, "", signo);
  if (enMiles.fallo) return enMiles;
  if (despues.endsWith("0")) return { opciones: [enMiles.centimos, terminar(antes, despues.slice(0, 2), signo).centimos] };
  return ultimo === "." ? enMiles : { opciones: [enMiles.centimos] };
}

function terminar(entero, decimales, signo) {
  const centimos = Number(entero) * 100 + Number(decimales.padEnd(2, "0"));
  return esCentimos(centimos) ? { centimos: centimos ? signo * centimos : 0 } : { fallo: "El máximo son 100 millones de euros." };
}

/** Si un texto parece llevar un número de cuenta (IBAN) o de tarjeta. Cauce no los guarda. */
export function pareceNumeroBancario(texto) {
  const limpio = String(texto ?? "").normalize("NFKC");
  const cifras = (trozo) => trozo.replace(/\D/g, "").length;
  const conLetras = limpio.match(/(?<![a-z])[a-z]{2}[\s.-]?\d{2}(?:[\s.-]?[a-z\d]){11,30}/gi) ?? [];
  return conLetras.some((trozo) => cifras(trozo) >= 10) || /\d(?:[\s./_-]{0,3}\d){12,}/.test(limpio);
}

// --- Saldos

const diasDe = (saldos) => Object.keys(saldos).sort();
export const estaAbierta = ({ cerrada }, dia) => !cerrada || dia < cerrada;
const signoDe = ({ tipo }) => (tipo === DEUDA ? -1 : 1);

/** El último saldo de una cuenta hasta un día: { dia, saldo, movimiento } o null. */
export function saldoEn(saldos, id, dia) {
  const suyo = diasDe(saldos).findLast((uno) => uno <= dia && saldos[uno][id]);
  return suyo ? { dia: suyo, ...saldos[suyo][id] } : null;
}

/** Lo que suma entre todas un día. Las deudas restan y las cerradas no cuentan. */
export const totalEn = ({ cuentas, saldos }, dia) =>
  cuentas.filter((cuenta) => estaAbierta(cuenta, dia)).reduce((suma, cuenta) => suma + signoDe(cuenta) * (saldoEn(saldos, cuenta.id, dia)?.saldo ?? 0), 0);

export const movimientosDe = (saldos, id) => Object.values(saldos).reduce((suma, dia) => suma + (dia[id]?.movimiento ?? 0), 0);

/** Lo que se ha puesto en una cuenta, o null si no se lleva. */
export const aportadoDe = (cuenta, saldos) => (cuenta.aportado === null || cuenta.tipo === DEUDA ? null : cuenta.aportado + movimientosDe(saldos, cuenta.id));

/**
 * El total de cada día en que cambió algo, del más antiguo al más reciente:
 * { dia, total, nuevas, cerradas }. Las dos últimas llevan nombres, para marcarlos en la línea.
 */
export function calcularSerie({ cuentas, saldos }, hoy) {
  const primero = new Map();
  for (const dia of diasDe(saldos)) for (const id of Object.keys(saldos[dia])) if (!primero.has(id)) primero.set(id, dia);
  const conSaldo = cuentas.filter(({ id, cerrada }) => primero.has(id) && (!cerrada || primero.get(id) < cerrada));
  const cierres = conSaldo.map(({ cerrada }) => cerrada).filter(Boolean);
  const apuntados = diasDe(saldos).filter((dia) => conSaldo.some((cuenta) => saldos[dia][cuenta.id] && estaAbierta(cuenta, dia)));
  const dias = [...new Set([...apuntados, ...cierres])].filter((dia) => dia <= hoy).sort();
  return dias.map((dia, indice) => ({
    dia,
    total: totalEn({ cuentas: conSaldo, saldos }, dia),
    nuevas: indice ? conSaldo.filter(({ id }) => primero.get(id) === dia).map(({ nombre }) => nombre) : [],
    cerradas: conSaldo.filter(({ cerrada }) => cerrada === dia).map(({ nombre }) => nombre),
  }));
}

/**
 * La parte de la serie de los últimos `meses`, o toda con 0. Si empieza a mitad, va delante lo que había
 * entonces, con `arrastrado`.
 */
export function recortarSerie(serie, meses, hoy) {
  if (!meses) return serie;
  const desde = sumarMeses(hoy, -meses);
  const dentro = serie.filter(({ dia }) => dia >= desde);
  const anterior = serie.findLast(({ dia }) => dia < desde);
  return anterior && dentro.length && dentro[0].dia > desde ? [{ ...anterior, dia: desde, nuevas: [], cerradas: [], arrastrado: true }, ...dentro] : dentro;
}

/**
 * Los días en que se puso al día. Estrenar una cuenta, sin tocar las demás, no cuenta: sus cifras
 * siguen siendo de antes.
 */
function puestasAlDia({ saldos }, hoy) {
  const vistas = new Set();
  return diasDe(saldos).filter((dia) => {
    const ids = Object.keys(saldos[dia]);
    const cuenta = !vistas.size || ids.some((id) => vistas.has(id));
    ids.forEach((id) => vistas.add(id));
    return cuenta && ids.length > 0 && dia <= hoy;
  });
}

/** El total, lo que cambió la última vez y de cuándo es. `cambio` y `dia` son null si aún no se sabe. */
export function resumirDinero(datos, hoy) {
  const dia = puestasAlDia(datos, hoy).at(-1) ?? null;
  const serie = calcularSerie(datos, hoy);
  const anterior = serie.findLast((punto) => dia && punto.dia < dia);
  return { total: totalEn(datos, hoy), cambio: anterior ? totalEn(datos, dia) - anterior.total : null, dia };
}

/** Porcentajes enteros que suman 100 justos: lo que falta va a los que más decimales perdieron. */
export function porcentajes(valores) {
  const total = valores.reduce((suma, valor) => suma + valor, 0);
  if (!total) return valores.map(() => 0);
  const exactos = valores.map((valor) => (valor * 100) / total);
  const enteros = exactos.map(Math.floor);
  const orden = exactos.map((_, indice) => indice).sort((uno, otro) => exactos[otro] - enteros[otro] - (exactos[uno] - enteros[uno]) || uno - otro);
  const faltan = 100 - enteros.reduce((suma, valor) => suma + valor, 0);
  for (const indice of orden.slice(0, faltan)) enteros[indice] += 1;
  return enteros;
}

/** Dónde está: { tipos: [{ tipo, total, porcentaje }], deudas }. `tipos`, en su orden; las deudas van aparte. */
export function repartirPorTipos({ cuentas, saldos }, tipos, hoy) {
  const suma = (tipo) => totalEn({ cuentas: cuentas.filter((cuenta) => cuenta.tipo === tipo), saldos }, hoy);
  const conAlgo = tipos.filter((tipo) => tipo !== DEUDA).map((tipo) => ({ tipo, total: suma(tipo) })).filter(({ total }) => total > 0);
  const partes = porcentajes(conAlgo.map(({ total }) => total));
  return { tipos: conAlgo.map((uno, indice) => ({ ...uno, porcentaje: partes[indice] })), deudas: Math.abs(suma(DEUDA)) };
}

/**
 * Eje de la gráfica: { minimo, maximo, marcas, desdeCero }. Empieza en cero salvo que la línea quedara casi
 * plana; entonces abarca al menos una quinta parte del total, para no exagerar los cambios.
 */
export function calcularEje(valores) {
  const [menor, mayor] = [Math.min(...valores), Math.max(...valores)];
  const desdeCero = menor >= 0 ? menor < mayor / 2 || !mayor : mayor > 0;
  let [desde, hasta] = desdeCero ? [Math.min(0, menor), Math.max(0, mayor)] : [menor, mayor];
  const abarca = Math.max(hasta - desde, Math.max(Math.abs(mayor), Math.abs(menor)) / 5, 100);
  const sobra = (abarca - (hasta - desde)) / 2;
  if (desdeCero) hasta = Math.max(hasta, desde + abarca);
  else [desde, hasta] = [desde - sobra, hasta + sobra];

  const bruto = (hasta - desde) / 3;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const paso = Math.max(1, [1, 2, 2.5, 5, 10].find((uno) => uno * potencia >= bruto) * potencia);
  const minimo = Math.floor(desde / paso) * paso;
  const maximo = Math.ceil(hasta / paso) * paso;
  const marcas = Array.from({ length: Math.round((maximo - minimo) / paso) + 1 }, (_, indice) => Math.round(minimo + indice * paso));
  return { minimo, maximo, marcas, desdeCero: marcas.includes(0) };
}
