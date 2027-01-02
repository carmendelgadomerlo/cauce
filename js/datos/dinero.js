// Parte del almacén que lleva «Mi dinero». Los importes van en céntimos; ver js/plan/dinero.js.
// Los fallos que se le enseñan a la persona son `ErrorDinero`, y nunca llevan cifras.
import { limpiar, TIPOS_CUENTA } from "../modulos/colecciones.js";
import {
  aportadoDe,
  calcularSerie,
  esCentimos,
  estaAbierta,
  movimientosDe,
  pareceNumeroBancario,
  RECORDATORIO,
  repartirPorTipos,
  resumirDinero,
  saldoEn,
  SALDO_MAXIMO,
} from "../plan/dinero.js";
import { esClave } from "../plan/fechas.js";
import { idDe } from "../plan/ids.js";
import { conDias, sumarMeses, totalMensual } from "../plan/renovaciones.js";

export class ErrorDinero extends Error {
  name = "ErrorDinero";
}
const exigir = (condicion, texto) => {
  if (!condicion) throw new ErrorDinero(texto);
};

// Siempre el mismo: así no hay dos, aunque se encienda en dos dispositivos.
const ID_RECORDATORIO = idDe("dinero", "recordatorio");

/** Los saldos de una cuenta que se borra. */
export function quitarSaldos(datos, id) {
  for (const [dia, saldos] of Object.entries(datos.saldos)) {
    delete saldos[id];
    if (!Object.keys(saldos).length) delete datos.saldos[dia];
  }
}

export function crearDinero({ leerAlDia, cambiar, hoy, crearId, buscar }) {
  /** Cambia las cuentas o los saldos y devuelve cómo dejar como estaban los de `dias` y las cuentas de `ids`. */
  function cambiarConVuelta({ dias = [], ids = [] }, accion) {
    return cambiar((datos) => {
      const antes = {
        dias: dias.map((dia) => [dia, structuredClone(datos.saldos[dia])]),
        cuentas: ids.map((id) => [id, structuredClone(datos.cuentas.find((una) => una.id === id))]),
      };
      accion(datos);
      return async () =>
        cambiar((ahora) => {
          for (const [dia, saldos] of antes.dias) ponerDia(ahora, dia, saldos);
          for (const [id, cuenta] of antes.cuentas) Object.assign(buscar(ahora, "cuentas", id), cuenta);
        });
    });
  }

  /** Deja los saldos de un día. Sin ninguno, el día se quita. */
  function ponerDia(datos, dia, saldos) {
    const conCuenta = Object.entries(saldos ?? {}).filter(([id]) => datos.cuentas.some((cuenta) => cuenta.id === id));
    if (conCuenta.length) datos.saldos[dia] = Object.fromEntries(conCuenta);
    else delete datos.saldos[dia];
  }

  const revisarDia = (dia) => {
    exigir(esClave(dia), "Elige un día.");
    exigir(dia <= hoy(), "El día no puede ser posterior a hoy.");
  };

  const recordatorioDe = ({ renovaciones }) => {
    const suyo = renovaciones.find(({ id }) => id === ID_RECORDATORIO);
    return suyo && !suyo.hecha ? { dia: suyo.dia, fecha: suyo.fecha } : null;
  };

  return {
    async cargarDinero() {
      const datos = leerAlDia();
      const dia = hoy();
      const { modulos } = datos.preferencias;
      const tipos = TIPOS_CUENTA.map(({ id }) => id);
      return {
        hoy: dia,
        activo: modulos.includes("dinero"),
        enInicio: datos.dinero.tarjeta,
        cuentas: datos.cuentas.map((cuenta) => {
          const ultimo = saldoEn(datos.saldos, cuenta.id, dia);
          return { ...cuenta, abierta: estaAbierta(cuenta, dia), ultimo, puesto: aportadoDe(cuenta, datos.saldos) };
        }),
        saldos: datos.saldos,
        ...resumirDinero(datos, dia),
        serie: calcularSerie(datos, dia),
        reparto: repartirPorTipos(datos, tipos, dia),
        // Los calcula Recordatorios. Con ese módulo apagado, no se enseñan.
        gastosFijos: modulos.includes("renovaciones") ? totalMensual(datos.renovaciones) : null,
        recordatorio: recordatorioDe(datos),
      };
    },

    /**
     * Crea una cuenta, con su `saldo` de hoy, o cambia la que ya existe. `puesto` es lo aportado en total, o
     * null si no se lleva; sin él, al editar se queda como estaba. Devuelve su id.
     */
    async guardarCuenta({ id, puesto, saldo, ...cuenta }) {
      for (const [campo, donde] of [["nombre", "el nombre"], ["nota", "la nota"]]) {
        exigir(!pareceNumeroBancario(cuenta[campo]), `En ${donde} parece que hay un número de cuenta o de tarjeta. Cauce no los guarda, por seguridad. Quítalo y vuelve a guardar.`);
      }
      return cambiar((datos) => {
        const anterior = id ? buscar(datos, "cuentas", id) : null;
        const movido = anterior ? movimientosDe(datos.saldos, id) : 0;
        const aportado = puesto === undefined ? (anterior?.aportado ?? null) : puesto === null ? null : puesto - movido;
        const limpia = limpiar("cuentas", { ...cuenta, aportado });
        if (anterior) {
          Object.assign(anterior, limpia);
          return id;
        }
        exigir(esCentimos(saldo), "Escribe cuánto hay ahora.");
        const nueva = { id: crearId(), ...limpia, cerrada: null };
        datos.cuentas.push(nueva);
        datos.saldos[hoy()] = { ...datos.saldos[hoy()], [nueva.id]: { saldo, movimiento: 0 } };
        return nueva.id;
      });
    },

    /** Deja de contar desde hoy, o vuelve a contar. Su historia no se toca. Devuelve cómo deshacerlo. */
    async cerrarCuenta(id, cerrar) {
      return cambiarConVuelta({ ids: [id] }, (datos) => {
        buscar(datos, "cuentas", id).cerrada = cerrar ? hoy() : null;
      });
    },

    /**
     * Guarda los saldos de un día: [{ id, saldo, movimiento }]. Si ese día ya los tenía, los sustituye.
     * Devuelve cómo deshacerlo.
     */
    async ponerAlDia(dia, saldos) {
      revisarDia(dia);
      exigir(saldos.length, "No hay ningún saldo que guardar.");
      for (const { saldo, movimiento } of saldos) exigir(esCentimos(saldo) && esCentimos(movimiento, -SALDO_MAXIMO), "Revisa los importes.");
      return cambiarConVuelta({ dias: [dia] }, (datos) => {
        for (const { id, saldo, movimiento } of saldos) {
          exigir(estaAbierta(buscar(datos, "cuentas", id), dia), "Una de las cuentas ya estaba cerrada ese día.");
          datos.saldos[dia] = { ...datos.saldos[dia], [id]: { saldo, movimiento } };
        }
      });
    },

    /** Borra los saldos de un día. Las cuentas se quedan con los de antes. Devuelve cómo deshacerlo. */
    async borrarSaldos(dia) {
      return cambiarConVuelta({ dias: [dia] }, (datos) => {
        exigir(datos.saldos[dia], "Ese día ya no está.");
        delete datos.saldos[dia];
      });
    },

    /** Recordatorio mensual, el `dia` del mes que se elija. Con null, se quita. Usa Recordatorios. */
    async recordarDinero(dia) {
      exigir(dia === null || (Number.isInteger(dia) && dia >= 1 && dia <= 31), "Elige un día del 1 al 31.");
      cambiar((datos) => {
        const suyo = datos.renovaciones.find(({ id }) => id === ID_RECORDATORIO);
        if (dia === null) {
          datos.renovaciones = datos.renovaciones.filter((una) => una !== suyo);
          return;
        }
        const esteMes = sumarMeses(hoy(), 0, dia);
        const fecha = esteMes >= hoy() ? esteMes : sumarMeses(hoy(), 1, dia);
        const nuevo = conDias(
          { nombre: RECORDATORIO, categoria: "otros", nota: "", ...suyo, fecha, fin: null, repeticion: "1", anios: 0, antelacion: "0", importe: 0, hecha: false },
          { dia },
        );
        delete nuevo.pospuesto;
        if (suyo) Object.assign(suyo, nuevo);
        else datos.renovaciones.push({ id: ID_RECORDATORIO, ...nuevo, historial: [] });
        const { modulos } = datos.preferencias;
        if (!modulos.includes("renovaciones")) modulos.push("renovaciones");
      });
    },

    /** Si sale también en Inicio. */
    async ponerDineroEnInicio(tarjeta) {
      cambiar((datos) => {
        datos.dinero.tarjeta = Boolean(tarjeta);
      });
    },
  };
}
