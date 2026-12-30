// Agua: tarjeta de Hoy, con gotas y planta, y su pantalla «Configurar».
import { crear, crearSvg } from "../dom.js";
import { contarVasos, MAXIMO_VASOS, textoVasos } from "../modulos/agua.js";
import { crearVolver, montarPantalla } from "./comunes.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

// --- Planta

const TALLO = "M0 0C-3-20 3-50 0-80";
const HOJA = "M0 0C6-13 24-16 36-5 25 8 9 9 0 0Z";
// `altura`: sitio en el tallo. `desde`: parte del objetivo a partir de la que brota.
const HOJAS = [
  { altura: 0.3, lado: 1, desde: 0 },
  { altura: 0.42, lado: -1, desde: 0 },
  { altura: 0.62, lado: 1, desde: 0 },
  { altura: 0.74, lado: -1, desde: 0 },
  { altura: 0.16, lado: -1, desde: 0.15 },
  { altura: 0.52, lado: 1, desde: 0.3 },
  { altura: 0.56, lado: -1, desde: 0.45 },
  { altura: 0.84, lado: 1, desde: 0.55 },
  { altura: 0.9, lado: -1, desde: 0.65 },
  { altura: 1, lado: 1, desde: 0.75 },
  { altura: 1, lado: -1, desde: 0.8 },
];

/** Planta que pasa de tener sed (hojas caídas) a estar frondosa. Es un adorno: el dato va escrito. */
function crearPlanta() {
  const tallo = crearSvg("path", { class: "planta__tallo", d: TALLO });
  const hojas = HOJAS.map(() => crearSvg("path", { class: "planta__hoja", d: HOJA }));
  const nodo = crearSvg(
    "svg",
    { class: "planta", viewBox: "0 0 120 150", "aria-hidden": "true" },
    crearSvg("g", { transform: "translate(60 112)" }, tallo, ...hojas),
    crearSvg("path", { class: "planta__maceta", d: "M36 108h48v9h-4l-5 27H45l-5-27h-4z" }),
  );

  /** `vida` va de 0 (con sed) a 1 (frondosa). */
  const actualizar = (vida) => {
    const alto = 0.65 + 0.35 * vida;
    tallo.style.transform = `scaleY(${alto})`;
    hojas.forEach((hoja, indice) => {
      const { altura, lado, desde } = HOJAS[indice];
      // Con sed, todas caen. Con agua, las de abajo se abren y las de arriba se levantan.
      const caida = 50 - (45 + 60 * altura) * vida;
      // Las de abajo son más grandes.
      const tamano = 1.3 - 0.45 * altura;
      const brote = desde === 0 ? 0.65 + 0.35 * vida : Math.min(1, Math.max(0, (vida - desde) * 5));
      hoja.style.transform = `translateY(${-80 * altura * alto}px) scaleX(${lado}) rotate(${caida}deg) scale(${brote * tamano})`;
    });
    nodo.style.setProperty("--vida", `${Math.round(vida * 100)}%`);
  };
  return { nodo, actualizar };
}

// --- Tarjeta de Hoy

export function crearAgua(almacen, { fecha, vasos }) {
  const texto = crear("p", { class: "texto-grande", "aria-live": "polite" });
  const planta = crearPlanta();

  const actualizar = () => {
    const llenos = contarVasos(vasos);
    texto.textContent = textoVasos(llenos, vasos.length);
    planta.actualizar(llenos / vasos.length);
  };

  const gotas = vasos.map((lleno, indice) => {
    const control = crear("input", { class: "gota__control", type: "checkbox", "aria-label": `Vaso ${indice + 1}` });
    control.checked = lleno;
    control.addEventListener("change", async () => {
      const nuevo = control.checked;
      const bien = await intentar(
        () => almacen.marcarVaso(fecha, indice, nuevo),
        () => {
          control.checked = !nuevo;
        },
      );
      if (!bien) return;
      vasos[indice] = nuevo;
      actualizar();
    });
    const dibujo = crearSvg(
      "svg",
      { class: "gota__dibujo", viewBox: "0 0 24 24", "aria-hidden": "true" },
      crearSvg("path", { class: "gota__forma", d: "M12 2C12 2 4.5 10 4.5 14.5a7.5 7.5 0 0 0 15 0C19.5 10 12 2 12 2Z" }),
      crearSvg("path", { class: "gota__tick", d: "M8.5 14.5l2.5 2.5 4.5-5" }),
    );
    return crear("label", { class: "gota" }, control, dibujo);
  });

  actualizar();
  return crear(
    "section",
    { class: "tarjeta", "aria-labelledby": "titulo-agua" },
    crear("h2", { id: "titulo-agua" }, "Agua"),
    crear(
      "div",
      { class: "agua" },
      crear(
        "div",
        { class: "agua__vasos" },
        texto,
        crear("div", { class: "gotas", role: "group", "aria-labelledby": "titulo-agua" }, ...gotas),
      ),
      planta.nodo,
    ),
  );
}

// --- Configurar

export function mostrarConfigurarAgua(contenedor, almacen) {
  return montarPantalla(contenedor, {
    titulo: "Configurar agua",
    lineas: [crearVolver("#/modulos", "Mis módulos")],
    clase: "pila",
    cargando: "Cargando tu objetivo…",
    error: "No he podido cargar tu objetivo",
    pedir: () => almacen.cargarAgua(),
    pintar: ({ objetivo }) => [crearFormulario(almacen, objetivo)],
  });
}

function crearFormulario(almacen, objetivo) {
  const entrada = crear("input", {
    class: "campo campo--corto",
    id: "vasos",
    type: "number",
    inputmode: "numeric",
    min: 1,
    max: MAXIMO_VASOS,
    required: "",
    "aria-describedby": "ayuda-vasos",
  });
  entrada.value = objetivo ?? "";

  const formulario = crear(
    "form",
    { class: "tarjeta" },
    crear("h2", {}, crear("label", { for: "vasos" }, "Vasos al día")),
    crear("p", { id: "ayuda-vasos" }, `La cantidad la eliges tú: Cauce no recomienda ninguna. Caben hasta ${MAXIMO_VASOS} gotas.`),
    entrada,
    crear("button", { class: "boton", type: "submit" }, "Guardar"),
  );
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (await intentar(() => almacen.guardarObjetivoAgua(Number(entrada.value)))) mostrarMensaje("Guardado.");
  });
  return formulario;
}
