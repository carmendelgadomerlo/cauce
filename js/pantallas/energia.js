// Energía: el selector del 1 al 5 y la oferta de aligerar el día.
import { crear, crearBoton } from "../dom.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

const ENERGIA_BAJA = 2; // Con 1 o 2 se ofrece aligerar el día.
export const NIVELES_ENERGIA = ["Muy baja", "Baja", "Media", "Alta", "Muy alta"];

export const esEnergiaBaja = (nivel) => Boolean(nivel) && nivel <= ENERGIA_BAJA;

export function crearEnergia(almacen, dia, recargar) {
  const resumen = crear("p", { class: "texto-suave", "aria-live": "polite" });
  const oferta = crear("div", { class: "energia__oferta", "aria-live": "polite" });
  let elegido = dia.energia;
  const controles = [];

  const actualizar = () => {
    controles.forEach((control, indice) => {
      control.checked = elegido === indice + 1;
    });
    resumen.textContent = elegido
      ? `Hoy: ${elegido}, ${NIVELES_ENERGIA[elegido - 1].toLowerCase()}.`
      : "Puedes marcarla o dejarla sin marcar.";
    oferta.replaceChildren(...(esEnergiaBaja(elegido) ? crearOferta(almacen, dia.aligerar, recargar) : []));
  };

  const opciones = NIVELES_ENERGIA.map((nombre, indice) => {
    const nivel = indice + 1;
    const control = crear("input", { class: "energia__control", type: "radio", name: "energia", value: nivel });
    controles.push(control);
    control.addEventListener("change", async () => {
      if (await intentar(() => almacen.guardarEnergia(dia.fecha, nivel))) elegido = nivel;
      actualizar();
    });
    return crear(
      "label",
      { class: "energia__opcion" },
      control,
      crear("span", { class: "energia__numero" }, String(nivel)),
      " ",
      crear("span", { class: "energia__nombre" }, nombre),
    );
  });

  actualizar();
  return crear(
    "section",
    { class: "tarjeta", "aria-labelledby": "titulo-energia" },
    crear("h2", { id: "titulo-energia" }, "¿Cómo estás de energía?"),
    crear("div", { class: "energia", role: "radiogroup", "aria-labelledby": "titulo-energia" }, ...opciones),
    resumen,
    oferta,
  );
}

/** Con poca energía se ofrece aligerar. La app no lo hace sola. */
export function crearOferta(almacen, aligerar, recargar) {
  if (aligerar === "no") {
    return [crear("p", {}, "No puedo pasar a otro día lo que requiere concentración: no hay sitio o llegarías tarde a un objetivo.")];
  }
  if (aligerar !== "si") return [];
  return [
    crear("p", {}, "Si quieres, paso a otros días lo que requiere concentración."),
    crearBoton("Aligerar el día", async () => {
      if (!(await intentar(() => almacen.aligerarDia()))) return;
      mostrarMensaje("He aligerado tu día.");
      recargar();
    }),
  ];
}
