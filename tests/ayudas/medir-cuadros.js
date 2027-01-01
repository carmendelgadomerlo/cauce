// Mide los cuadros para tests/contraste.test.js. Solo hace falta al cambiar uno: abre la app con Live Server,
// pega esto en la consola del navegador y guarda lo que devuelve en colores-cuadros.json.
// Node no sabe leer un JPG sin añadir una librería, y por eso se mide aquí.
// `oscuro` y `claro`: los colores medios del trozo de 16 × 16 px más oscuro y del más claro.
await (async () => {
  const LADO = 16;
  const brillo = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const resultado = {};
  for (let mes = 1; mes <= 12; mes += 1) {
    const nombre = String(mes).padStart(2, "0");
    const archivo = await (await fetch(`assets/cuadros/${nombre}-1400.jpg`)).blob();
    const imagen = await createImageBitmap(archivo);
    const pincel = new OffscreenCanvas(imagen.width, imagen.height).getContext("2d", { willReadFrequently: true });
    pincel.drawImage(imagen, 0, 0);
    const trozos = [];
    for (let y = 0; y + LADO <= imagen.height; y += LADO) {
      for (let x = 0; x + LADO <= imagen.width; x += LADO) {
        const { data } = pincel.getImageData(x, y, LADO, LADO);
        const suma = [0, 0, 0];
        for (let punto = 0; punto < data.length; punto += 4) for (let canal = 0; canal < 3; canal += 1) suma[canal] += data[punto + canal];
        trozos.push(suma.map((total) => Math.round(total / LADO ** 2)));
      }
    }
    trozos.sort((uno, otro) => brillo(uno) - brillo(otro));
    const huella = new Uint8Array(await crypto.subtle.digest("SHA-256", await archivo.arrayBuffer()));
    resultado[nombre] = { huella: [...huella].map((byte) => byte.toString(16).padStart(2, "0")).join(""), oscuro: trozos[0], claro: trozos.at(-1) };
  }
  return JSON.stringify(resultado, null, 2);
})();
