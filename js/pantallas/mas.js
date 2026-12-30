import { crear } from "../dom.js";
import { crearCabecera } from "./comunes.js";

const ENLACES = [
  { href: "#/modulos", nombre: "Mis módulos", detalle: "Elige qué quieres organizar y configúralo." },
  { href: "#/calendario", nombre: "Calendario", detalle: "Tus citas, mes a mes.", modulo: "calendario" },
  { href: "#/estadisticas", nombre: "Estadísticas", detalle: "Tus horas por semana, mes y año.", modulo: "estadisticas" },
  { href: "#/ajustes", nombre: "Ajustes", detalle: "Horas máximas y tus datos." },
];

export async function mostrarMas(contenedor, almacen) {
  const lista = crear("ul", { class: "lista" });
  contenedor.replaceChildren(
    crearCabecera(crear("h1", { tabindex: "-1" }, "Más"), []),
    crear("section", { class: "tarjeta" }, lista),
  );
  // Si no se pueden leer los módulos, se muestran todos los enlaces.
  const modulos = await almacen.cargarMenu().catch(() => null);
  for (const { href, nombre, detalle, modulo } of ENLACES) {
    if (modulo && modulos && !modulos.has(modulo)) continue;
    lista.append(
      crear(
        "li",
        { class: "fila" },
        crear("a", { class: "fila__enlace", href }, nombre),
        crear("p", { class: "texto-suave" }, detalle),
      ),
    );
  }
}
