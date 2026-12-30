// Solo para desarrollar: permite ver los estados de carga y de error de cada pantalla.
const CONSULTAS = [
  "cargarDia",
  "cargarSemana",
  "cargarEstadisticas",
  "cargarObjetivos",
  "cargarObjetivo",
  "cargarPreferencias",
  "cargarAgua",
  "cargarCalendario",
  "cargarMontanas",
  "cargarTablero",
  "cargarAnimo",
  "listar",
];

export function simularEstado(almacen, estado) {
  if (estado !== "cargando" && estado !== "error") return almacen;
  const simulado = { ...almacen };
  for (const nombre of CONSULTAS) {
    let haFallado = false;
    simulado[nombre] = async (...argumentos) => {
      if (estado === "cargando") return new Promise(() => {});
      // Falla solo la primera vez, para poder probar «Reintentar».
      if (!haFallado) {
        haFallado = true;
        throw new Error("Fallo de prueba");
      }
      return almacen[nombre](...argumentos);
    };
  }
  return simulado;
}
