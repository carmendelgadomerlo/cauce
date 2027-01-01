// Lo que traen en la dirección los enlaces de los correos de Supabase. Sin DOM.
// Con PKCE el código llega como «?code=…», así que no choca con las rutas «#/…» de la app. Los errores pueden
// llegar en los dos sitios.

/** { codigo, esAlta } si trae un código («?alta» la pone la app al crear una cuenta), { error: true } si el enlace ya no vale y null si no es un enlace de esos. */
export function leerEnlace({ search, hash }) {
  const busqueda = new URLSearchParams(search);
  const ancla = hash.startsWith("#/") ? new URLSearchParams() : new URLSearchParams(hash.slice(1));
  if (busqueda.has("error") || ancla.has("error") || ancla.has("access_token")) return { error: true };
  const codigo = busqueda.get("code");
  return codigo ? { codigo, esAlta: busqueda.has("alta") } : null;
}
