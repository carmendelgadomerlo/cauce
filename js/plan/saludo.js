/** «Buenos días» de 6 a 13, «Buenas tardes» de 13 a 21 y «Buenas noches» el resto. */
export function saludar(fecha, nombre) {
  const hora = fecha.getHours();
  const saludo = hora >= 6 && hora < 13 ? "Buenos días" : hora >= 13 && hora < 21 ? "Buenas tardes" : "Buenas noches";
  return nombre ? `${saludo}, ${nombre}` : saludo;
}
