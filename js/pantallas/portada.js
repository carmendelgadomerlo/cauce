// Portada al abrir la app: el cuadro de la Entrada y el logo, con el río dibujándose.
// La app se carga y se usa debajo: esto es solo una capa que se quita sola.
import { crear, crearSvg } from "../dom.js";
import { crearCuadroEntrada } from "./cuadros.js";

// Desde que el logo está listo: el río se dibuja en 1,8 s, el logo se queda quieto medio segundo y funde.
// El dibujo y el fundido están en css/pantallas.css.
const DURACION = 2300;
const FUNDIDO = 500;
const DURACION_QUIETA = 1000; // Con menos movimiento: el logo ya dibujado, sin animar nada.
const ESPERA_MAXIMA = 4000; // Si el logo no llega.
const LOGO = "assets/logo/cauce-logo-claro.svg";
// Eje del río del logo, sacado de sus propias formas. No se ve: solo sirve para ir destapándolo.
const EJE_RIO =
  "M66 44 64 46 51 47.2 37.1 49.6 25.8 53.5 18.9 59.3 17.3 66.3 23.3 73.6 33.3 80 45.6 85.8 55.2 92.1 62 100.7 66 114";
const COLORES_RIO = ["#a9bccb", "#7b9ab3", "#4d6f8c"];

/** El logo de siempre, con una máscara sobre las tres formas del río. */
async function crearLogo() {
  const respuesta = await fetch(LOGO);
  if (!respuesta.ok) throw new Error("No está el logo.");
  const svg = document.importNode(
    new DOMParser().parseFromString(await respuesta.text(), "image/svg+xml").documentElement,
    true,
  );
  const rio = [...svg.querySelectorAll("path")].filter((forma) => COLORES_RIO.includes(forma.getAttribute("fill")));
  const agua = crearSvg("g", { mask: "url(#portada-rio)" });
  rio[0].before(agua);
  agua.append(...rio);
  svg.prepend(
    crearSvg(
      "mask",
      { id: "portada-rio", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: 100, height: 120 },
      crearSvg("path", { class: "portada__eje", d: EJE_RIO, pathLength: 1 }),
    ),
  );
  svg.setAttribute("class", "portada__logo");
  return svg;
}

/** Sale cada vez que se abre o se recarga la página, no al cambiar de pantalla. */
export function mostrarPortada() {
  const quieta = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const portada = crear("div", { class: "portada", "aria-hidden": "true" }, crearCuadroEntrada("portada__cuadro"));
  let cerrada = false;

  const cerrar = () => {
    if (cerrada) return;
    cerrada = true;
    clearTimeout(espera);
    removeEventListener("keydown", alPulsarTecla, true);
    portada.classList.add("portada--fuera");
    setTimeout(() => portada.remove(), quieta ? 0 : FUNDIDO);
  };
  // La tecla solo salta la portada: no debe activar algo que aún no se ve.
  const alPulsarTecla = (evento) => {
    if (!evento.ctrlKey && !evento.metaKey && !evento.altKey) {
      evento.preventDefault();
      evento.stopPropagation();
    }
    cerrar();
  };

  portada.addEventListener("pointerdown", cerrar);
  addEventListener("keydown", alPulsarTecla, true);
  const espera = setTimeout(cerrar, ESPERA_MAXIMA);
  document.body.append(portada);
  crearLogo().then((logo) => {
    if (cerrada) return;
    clearTimeout(espera);
    portada.append(logo);
    setTimeout(cerrar, quieta ? DURACION_QUIETA : DURACION);
  }, cerrar);
}
