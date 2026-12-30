// Portada al abrir la app: el cuadro de la Entrada y el logo, con el río dibujándose.
// La app se carga y se usa debajo: esto es solo una capa que se quita sola.
import { crear, crearSvg } from "../dom.js";
import { crearCuadroEntrada } from "./cuadros.js";

const CLAVE = "cauce:portada";
const DURACION = 1300; // Luego funde en 450 ms: en total, menos de 1,8 s.
const FUNDIDO = 450;
const LOGO = "assets/logo/cauce-logo-claro.svg";
// Eje del río del logo, sacado de sus propias formas. No se ve: solo sirve para ir destapándolo.
const EJE_RIO =
  "M66 44 64 46 51 47.2 37.1 49.6 25.8 53.5 18.9 59.3 17.3 66.3 23.3 73.6 33.3 80 45.6 85.8 55.2 92.1 62 100.7 66 114";
const COLORES_RIO = ["#a9bccb", "#7b9ab3", "#4d6f8c"];

/** Una vez por sesión, y nunca si el sistema pide menos movimiento. */
function tocaPortada() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try {
    if (sessionStorage.getItem(CLAVE)) return false;
    sessionStorage.setItem(CLAVE, "vista");
    return true;
  } catch {
    return false; // Sin almacenamiento saldría en cada recarga.
  }
}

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

export function mostrarPortada() {
  if (!tocaPortada()) return;
  const portada = crear("div", { class: "portada", "aria-hidden": "true" }, crearCuadroEntrada("portada__cuadro"));
  let cerrada = false;

  const cerrar = () => {
    if (cerrada) return;
    cerrada = true;
    removeEventListener("keydown", alPulsarTecla, true);
    portada.classList.add("portada--fuera");
    setTimeout(() => portada.remove(), FUNDIDO);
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
  setTimeout(cerrar, DURACION);
  document.body.append(portada);
  // Si el logo tarda o falla, la portada se quita igual.
  crearLogo().then((logo) => portada.append(logo), () => {});
}
