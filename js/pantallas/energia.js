// Energía: los cinco botones y la oferta de aligerar el día.
import { crear, crearBoton } from "../dom.js";
import { intentar, mostrarMensaje } from "./mensajes.js";

const ENERGIA_BAJA = 2; // Con 1 o 2 se ofrece aligerar el día.
export const NIVELES_ENERGIA = ["Muy baja", "Baja", "Media", "Alta", "Muy alta"];

export const esEnergiaBaja = (nivel) => Boolean(nivel) && nivel <= ENERGIA_BAJA;

/** Los cinco números. Un toque marca uno y, si ya lo estaba, lo quita. */
export function crearEscala(almacen, { fecha, energia }, recargar) {
  return crear(
    "div",
    { class: "energia", role: "group", "aria-label": "Tu energía de hoy" },
    ...NIVELES_ENERGIA.map((nombre, indice) => {
      const nivel = indice + 1;
      const elegido = energia === nivel;
      const boton = crearBoton(
        "",
        async () => {
          if (await intentar(() => almacen.guardarEnergia(fecha, elegido ? null : nivel))) recargar([`energia-${nivel}`]);
        },
        "energia__opcion",
      );
      boton.append(crear("span", { class: "energia__numero" }, String(nivel)), " ", crear("span", { class: "energia__nombre" }, nombre));
      boton.setAttribute("aria-pressed", String(elegido));
      boton.dataset.foco = `energia-${nivel}`;
      return boton;
    }),
  );
}

/** Tarjeta de su apartado. */
export function crearEnergia(almacen, dia, recargar) {
  const { energia } = dia;
  return crear(
    "section",
    { class: "tarjeta", "aria-labelledby": "titulo-energia" },
    crear("h2", { id: "titulo-energia" }, "¿Cómo estás de energía?"),
    crearEscala(almacen, dia, recargar),
    crear("p", { class: "texto-suave" }, energia ? `Hoy: ${energia}, ${NIVELES_ENERGIA[energia - 1].toLowerCase()}. Tócalo otra vez para quitarlo.` : "Puedes marcarla o dejarla sin marcar."),
    ...(esEnergiaBaja(energia) ? crearOferta(almacen, dia.aligerar, recargar) : []),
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
