// Las barras crecen y los números corren una sola vez, al entrar en Estadísticas.
const DURACION = 550;
const frenar = (parte) => 1 - (1 - parte) ** 3;

/**
 * `medidas`: [{ barra, numero, hechos, textoDe }]. El valor final ya está puesto antes de empezar y vuelve a
 * estarlo al acabar; mientras corre, los lectores de pantalla leen ese final y no los números intermedios.
 * Con «reducir movimiento» no se mueve nada.
 */
export function animarMedidas(medidas) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let inicio = null;
  const finales = medidas.map(({ numero }) => numero?.textContent);
  const paso = (ahora) => {
    if (inicio === null) {
      inicio = ahora;
      medidas.forEach(({ numero }, indice) => numero?.setAttribute("aria-label", finales[indice]));
      medidas.forEach(({ numero }) => numero?.setAttribute("role", "img"));
    }
    const parte = frenar(Math.min(1, (ahora - inicio) / DURACION));
    medidas.forEach(({ barra, numero, hechos, textoDe }, indice) => {
      barra.value = hechos * parte;
      if (numero) numero.textContent = parte < 1 ? textoDe(Math.round(hechos * parte)) : finales[indice];
    });
    if (parte < 1) requestAnimationFrame(paso);
    else for (const { numero } of medidas) for (const atributo of ["role", "aria-label"]) numero?.removeAttribute(atributo);
  };
  requestAnimationFrame(paso);
}
