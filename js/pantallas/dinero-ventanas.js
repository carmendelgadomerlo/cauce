// Ventanas de «Mi dinero»: una cuenta, «Poner al día» y las veces anteriores.
// Con las cifras ocultas, los campos salen vacíos: vacío quiere decir que no cambia.
import { crear, crearBoton } from "../dom.js";
import { COLECCIONES, TIPOS_CUENTA } from "../modulos/colecciones.js";
import { DEUDA, escribirEuros, estaAbierta, formatearEuros, leerImporte, saldoEn } from "../plan/dinero.js";
import { crearBotonCifras, seVenCifras } from "./cifras.js";
import { formatearFecha } from "./comunes.js";
import { abrirVentana, borrarElemento, confirmar, crearControl } from "./editor.js";
import { mostrarError } from "./mensajes.js";

export const AVISO_NUMEROS = "No guardes números de cuenta o de tarjeta ni contraseñas: con un nombre que tú entiendas basta.";

/** El texto que explica un fallo. Los demás no se enseñan tal cual. */
const textoDe = (fallo) => (fallo.name === "ErrorDinero" ? fallo.message : "No he podido guardar. Vuelve a intentarlo.");

/**
 * Campo para un importe. `leer` devuelve céntimos, null si está vacío, o undefined si no se entiende; entonces
 * ya ha puesto debajo qué pasa o, si hay dos formas de leerlo, la pregunta.
 */
function crearCampoEuros({ id, etiqueta, nombre = "", ayuda = "", conSigno = false }, valor = null) {
  const entrada = crear("input", { class: "campo importe", id, type: "text", inputmode: conSigno ? "text" : "decimal", autocomplete: "off", maxlength: 30, "aria-describedby": `${id}-fallo${ayuda ? ` ${id}-ayuda` : ""}` });
  if (nombre) entrada.setAttribute("aria-label", nombre);
  const fallo = crear("div", { class: "importe__fallo", id: `${id}-fallo`, role: "alert" });
  const poner = (centimos) => {
    entrada.value = centimos === null ? "" : escribirEuros(centimos);
    limpiar();
  };
  const limpiar = () => {
    fallo.replaceChildren();
    entrada.removeAttribute("aria-invalid");
  };
  const leer = () => {
    const leido = leerImporte(entrada.value, { conSigno });
    limpiar();
    if ("centimos" in leido) return leido.centimos;
    entrada.setAttribute("aria-invalid", "true");
    if (leido.fallo) fallo.replaceChildren(crear("p", {}, leido.fallo));
    else {
      const elegir = (centimos) => () => {
        poner(centimos);
        entrada.focus();
      };
      fallo.replaceChildren(
        crear("p", {}, leido.opciones.length > 1 ? "¿Cuál de los dos quieres decir?" : "¿Quieres decir esto?"),
        crear("div", { class: "botones" }, ...leido.opciones.map((una) => crearBoton(formatearEuros(una), elegir(una), "opcion"))),
      );
    }
    return undefined;
  };
  entrada.addEventListener("input", limpiar);
  entrada.addEventListener("change", leer);
  poner(valor);
  return {
    entrada,
    fallo,
    poner,
    leer,
    nodo: crear("div", {}, crear("label", { class: "etiqueta", for: id }, etiqueta), entrada, fallo, ayuda ? crear("p", { class: "texto-suave", id: `${id}-ayuda` }, ayuda) : ""),
  };
}

const crearAcciones = (cerrar, ...otras) =>
  crear("div", { class: "botones" }, crear("button", { class: "boton", type: "submit" }, "Guardar"), crearBoton("Cancelar", () => cerrar(), "boton boton--secundario"), ...otras);

/** Formulario que guarda una sola vez aunque se pulse dos. `enviar` devuelve con qué se cierra, o undefined si falta algo. */
function crearFormulario(cerrar, hijos, enviar, ...otras) {
  const error = crear("p", { class: "formulario__error", role: "alert" });
  const formulario = crear("form", { class: "pila", novalidate: "" }, ...hijos, error, crearAcciones(cerrar, ...otras));
  let guardando = false;
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (guardando) return;
    guardando = true;
    error.textContent = "";
    try {
      const resultado = await enviar(error);
      if (resultado !== undefined) cerrar(resultado);
    } catch (fallo) {
      error.textContent = textoDe(fallo);
    }
    guardando = false;
  });
  return formulario;
}

/**
 * Añadir o editar una cuenta. Devuelve { mensaje, deshacer } si ha cambiado algo, o null.
 */
export function abrirCuenta(almacen, cuenta = null) {
  const visibles = !cuenta || seVenCifras(almacen);
  const [campoNombre, , , campoNota] = COLECCIONES.cuentas.campos;
  return abrirVentana(cuenta ? "Editar cuenta" : "Añadir una cuenta", (cerrar) => {
    const nombre = crearControl({ ...campoNombre, ayuda: "Por ejemplo: cuenta del día a día, hucha, fondo." }, cuenta?.nombre);
    const tipo = crearControl({ id: "tipo", etiqueta: "Tipo", tipo: "opcion", opciones: TIPOS_CUENTA }, cuenta?.tipo);
    const nota = crearControl({ ...campoNota, ayuda: AVISO_NUMEROS }, cuenta?.nota);
    const saldo = cuenta ? null : crearCampoEuros({ id: "campo-saldo", etiqueta: "Cuánto hay ahora", ayuda: "En euros. Si es una deuda, lo que falta por pagar." });
    const puesto = crearCampoEuros(
      {
        id: "campo-puesto",
        etiqueta: "Lo que has puesto tú (opcional)",
        ayuda: visibles ? "Lo que has ido metiendo en total. Sirve para ver la diferencia con lo que hay ahora." : "Las cifras están ocultas. Si lo dejas vacío, no cambia.",
        conSigno: Boolean(cuenta),
      },
      visibles ? (cuenta?.puesto ?? null) : null,
    );
    // Una deuda no lleva aportado.
    const ajustar = () => {
      puesto.nodo.hidden = tipo.leer() === DEUDA;
    };
    tipo.nodo.addEventListener("change", ajustar);
    ajustar();

    const guardar = async (error) => {
      if (!nombre.leer().trim()) {
        error.textContent = "Ponle un nombre.";
        nombre.nodo.querySelector("input").focus();
        return undefined;
      }
      const valores = { id: cuenta?.id, nombre: nombre.leer(), tipo: tipo.leer(), nota: nota.leer() };
      if (saldo) {
        valores.saldo = saldo.leer();
        if (valores.saldo === undefined || valores.saldo === null) {
          if (valores.saldo === null) error.textContent = "Escribe cuánto hay ahora. Si no hay nada, pon 0.";
          saldo.entrada.focus();
          return undefined;
        }
      }
      if (!puesto.nodo.hidden) {
        const leido = puesto.leer();
        if (leido === undefined) {
          puesto.entrada.focus();
          return undefined;
        }
        if (visibles || leido !== null) valores.puesto = leido;
      }
      const id = await almacen.guardarCuenta(valores);
      return { id, mensaje: cuenta ? "Guardado." : "Cuenta añadida.", deshacer: cuenta ? null : () => almacen.borrar("cuentas", id) };
    };

    const cerrarCuenta = async () => {
      const seguro = await confirmar(`¿Cerrar «${cuenta.nombre}»?`, "Desde hoy deja de contar en el total. Su historia se queda, y la puedes volver a abrir.", "Cerrar cuenta");
      if (!seguro) return;
      try {
        cerrar({ id: cuenta.id, mensaje: "Cuenta cerrada.", deshacer: await almacen.cerrarCuenta(cuenta.id, true) });
      } catch {
        mostrarError("No he podido cerrarla. Vuelve a intentarlo.");
      }
    };
    const borrar = async () => {
      if (await borrarElemento(almacen, "cuentas", cuenta)) cerrar({ borrada: true });
    };
    return crearFormulario(
      cerrar,
      [
        nombre.nodo,
        tipo.nodo,
        saldo?.nodo ?? "",
        puesto.nodo,
        nota.nodo,
        cuenta?.abierta ? crear("p", { class: "texto-suave" }, "El saldo se cambia en «Poner al día».") : "",
      ],
      guardar,
      cuenta?.abierta ? crearBoton("Cerrar cuenta", cerrarCuenta, "boton boton--secundario") : "",
      cuenta ? crearBoton("Borrar", borrar, "boton boton--secundario") : "",
    );
  });
}

const MOVIMIENTOS = [
  { id: "", nombre: "No he metido ni sacado" },
  { id: "1", nombre: "He metido" },
  { id: "-1", nombre: "He sacado" },
];

/**
 * Todas las cuentas de una vez. Con `corregir`, un día, se cambia lo de ese día. Devuelve { mensaje, deshacer }
 * o null.
 */
export function abrirPonerAlDia(almacen, { cuentas, saldos, hoy }, corregir = null) {
  return abrirVentana(corregir ? `Corregir el ${formatearFecha(corregir)}` : "Poner al día", (cerrar) => {
    let visibles = seVenCifras(almacen);
    const fecha = crear("input", { class: "campo", type: "date", id: "dia-saldos", max: hoy, required: "" });
    fecha.value = corregir ?? hoy;
    const aviso = crear("p", { role: "status" });
    const ocultas = crear("div", { class: "pila" });
    const hueco = crear("ul", { class: "lista" });
    const filas = new Map(cuentas.map((cuenta) => [cuenta.id, crearFilaSaldo(cuenta)]));

    const dia = () => fecha.value;
    const esValido = () => Boolean(dia()) && dia() <= hoy;
    /** Pone en cada campo lo último que se sabía ese día, salvo en los que ya se han tocado. */
    const rellenar = () => {
      if (!esValido()) return;
      const suyas = cuentas.filter((cuenta) => estaAbierta(cuenta, dia()));
      for (const { id } of suyas) filas.get(id).poner(saldoEn(saldos, id, dia()), saldos[dia()]?.[id]?.movimiento ?? 0, visibles);
      hueco.replaceChildren(...suyas.map(({ id }) => filas.get(id).nodo));
      aviso.textContent = !suyas.length ? "Ese día no había ninguna cuenta abierta." : saldos[dia()] && !corregir ? "Ese día ya tiene saldos. Lo que guardes ahora los sustituye." : "";
      ocultas.replaceChildren(
        ...(visibles
          ? []
          : [
              crear("p", {}, "Las cifras están ocultas. Lo que dejes vacío no cambia."),
              crear("div", { class: "botones" }, crearBotonCifras(almacen, () => {
                visibles = true;
                rellenar();
                hueco.querySelector("input")?.focus();
              })),
            ]),
      );
    };
    fecha.addEventListener("change", rellenar);
    rellenar();

    return crearFormulario(
      cerrar,
      [
        crear("p", {}, "Escribe lo que pone ahora en cada sitio. Lo que no cambie, déjalo igual."),
        corregir
          ? ""
          : crear("div", {}, crear("label", { class: "etiqueta", for: "dia-saldos" }, "Día"), fecha, crear("p", { class: "texto-suave" }, "Pon otro para añadir meses anteriores."), aviso),
        ocultas,
        hueco,
      ],
      async (error) => {
        if (!esValido()) {
          error.textContent = dia() ? "El día no puede ser posterior a hoy." : "Elige un día.";
          fecha.focus();
          return undefined;
        }
        const leidas = cuentas.filter((cuenta) => estaAbierta(cuenta, dia())).map(({ id }) => filas.get(id).leer());
        const mal = leidas.find((una) => una?.mal);
        if (mal) {
          mal.mal.focus();
          return undefined;
        }
        const deshacer = await almacen.ponerAlDia(dia(), leidas.filter(Boolean));
        return { mensaje: corregir ? "Corregido." : "Puesto al día.", deshacer };
      },
    );
  });
}

/** Una cuenta en «Poner al día»: su saldo y, si se lleva lo aportado, lo metido o sacado. */
function crearFilaSaldo({ id, nombre, tipo, puesto }) {
  const campo = crearCampoEuros({ id: `saldo-${id}`, etiqueta: nombre });
  const selector = crear("select", { class: "campo", "aria-label": `Dinero metido o sacado de ${nombre}` });
  const cuanto = crearCampoEuros({ id: `movimiento-${id}`, etiqueta: "Cuánto", nombre: `Cuánto, en ${nombre}` });
  const conMovimiento = puesto !== null;
  const tocados = new Set();
  let ultimo = null;
  let movido = 0;
  const ajustar = () => {
    cuanto.nodo.hidden = !["1", "-1"].includes(selector.value);
  };
  campo.entrada.addEventListener("input", () => tocados.add("saldo"));
  cuanto.entrada.addEventListener("input", () => tocados.add("movimiento"));
  selector.addEventListener("change", () => {
    tocados.add("movimiento");
    ajustar();
  });

  const nodo = crear(
    "li",
    { class: "saldo" },
    crear("label", { class: "saldo__nombre", for: `saldo-${id}` }, nombre, tipo === DEUDA ? crear("span", { class: "texto-suave" }, "Lo que debes") : ""),
    campo.entrada,
    campo.fallo,
    conMovimiento
      ? crear(
          "details",
          { class: "historial saldo__movimiento" },
          crear("summary", {}, "He metido o sacado dinero"),
          crear("div", { class: "saldo__cuanto" }, selector, cuanto.nodo),
          crear("p", { class: "texto-suave" }, "Ajusta lo que has puesto tú. Solo si no lo habías contado ya."),
        )
      : "",
  );
  return {
    nodo,
    poner(anterior, movimiento, visibles) {
      ultimo = anterior;
      movido = movimiento;
      if (!tocados.has("saldo")) campo.poner(visibles && anterior ? anterior.saldo : null);
      if (tocados.has("movimiento")) return;
      // Si ese día ya había uno y está oculto, se ofrece dejarlo.
      const deAntes = movimiento && !visibles ? [{ id: "igual", nombre: "Lo que ya había puesto" }] : [];
      selector.replaceChildren(...[...deAntes, ...MOVIMIENTOS].map((una) => crear("option", { value: una.id }, una.nombre)));
      selector.value = deAntes.length ? "igual" : movimiento ? String(Math.sign(movimiento)) : "";
      cuanto.poner(visibles && movimiento ? Math.abs(movimiento) : null);
      ajustar();
    },
    /** { id, saldo, movimiento }, null si ese día aún no había nada que apuntar, o { mal }, el campo que revisar. */
    leer() {
      const escrito = campo.leer();
      if (escrito === undefined) return { mal: campo.entrada };
      const saldo = escrito ?? ultimo?.saldo;
      let movimiento = selector.value === "igual" ? movido : 0;
      if (conMovimiento && ["1", "-1"].includes(selector.value)) {
        const centimos = cuanto.leer();
        if (centimos === undefined) return { mal: cuanto.entrada };
        movimiento = Number(selector.value) * (centimos ?? 0) || 0;
      }
      if (saldo === undefined) return movimiento ? { mal: campo.entrada } : null;
      return { id, saldo, movimiento: conMovimiento ? movimiento : movido };
    },
  };
}

/** Los días apuntados, del último al primero. Devuelve { corregir: día }, { mensaje, deshacer } o null. */
export function abrirAnteriores(almacen, { saldos }) {
  const dias = Object.keys(saldos).sort().reverse();
  return abrirVentana("Veces anteriores", (cerrar) =>
    crear(
      "div",
      { class: "pila" },
      crear(
        "ul",
        { class: "lista veces" },
        ...dias.map((dia) => {
          const cuantas = Object.keys(saldos[dia]).length;
          const borrar = async () => {
            const fecha = formatearFecha(dia);
            if (!(await confirmar(`¿Borrar el ${fecha}?`, "Se borran los saldos de ese día, y cada cuenta se queda con los de antes.", "Borrar"))) return;
            try {
              cerrar({ mensaje: "Borrado.", deshacer: await almacen.borrarSaldos(dia) });
            } catch {
              mostrarError("No he podido borrarlo. Vuelve a intentarlo.");
            }
          };
          const nombrar = (boton, accion) => {
            boton.setAttribute("aria-label", `${accion} el ${formatearFecha(dia)}`);
            return boton;
          };
          return crear(
            "li",
            { class: "elemento" },
            crear("div", { class: "elemento__texto" }, crear("p", {}, crear("strong", {}, formatearFecha(dia))), crear("p", { class: "texto-suave" }, cuantas === 1 ? "1 cuenta" : `${cuantas} cuentas`)),
            crear(
              "div",
              { class: "elemento__acciones" },
              nombrar(crearBoton("Corregir", () => cerrar({ corregir: dia }), "boton-texto"), "Corregir"),
              nombrar(crearBoton("Borrar", borrar, "boton-texto"), "Borrar"),
            ),
          );
        }),
      ),
      crear("div", { class: "botones" }, crearBoton("Cerrar", () => cerrar(), "boton boton--secundario")),
    ),
  );
}
