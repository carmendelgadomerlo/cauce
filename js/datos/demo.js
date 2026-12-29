// Almacén de demostración. Todos los datos son inventados y nada se guarda.

function crearDia() {
  const dentroDeDosDias = new Date();
  dentroDeDosDias.setDate(dentroDeDosDias.getDate() + 2);

  return {
    aviso: { minutos: 120, asunto: "estudio", fecha: dentroDeDosDias },
    energia: null,
    tareas: [
      { id: "1", titulo: "Repasar el tema 4", minutos: 90, tipo: "movible", hecha: true },
      { id: "2", titulo: "Editar las fotos del mercado", minutos: 60, tipo: "movible", hecha: false },
      { id: "3", titulo: "Caminar por el parque", minutos: 45, tipo: "movible", hecha: false },
      { id: "4", titulo: "Leer 20 páginas", minutos: 30, tipo: "movible", hecha: false },
      { id: "5", titulo: "Skincare de mañana", minutos: 15, tipo: "rutina", hecha: true },
      { id: "6", titulo: "Beber 6 vasos de agua", minutos: 0, tipo: "rutina", hecha: false },
      { id: "7", titulo: "Skincare de noche", minutos: 15, tipo: "rutina", hecha: false },
    ],
  };
}

/**
 * Crea el almacén. `estado` sirve para ver cada estado de la pantalla:
 * "vacia", "cargando" o "error". Con cualquier otro valor devuelve el día completo.
 */
export function crearAlmacenDemo(estado) {
  let intentos = 0;

  return {
    async cargarDia() {
      intentos += 1;
      if (estado === "cargando") return new Promise(() => {});
      // Solo falla la primera vez, para poder probar «Reintentar».
      if (estado === "error" && intentos === 1) throw new Error("Fallo de prueba");
      if (estado === "vacia") return { aviso: null, energia: null, tareas: [] };
      return crearDia();
    },
  };
}
