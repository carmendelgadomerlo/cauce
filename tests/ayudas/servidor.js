// Supabase de mentira, en memoria, para probar sin red y sin tocar el proyecto real. Responde a lo que pide la
// librería de verdad (js/externos/): entrar, renovar la sesión, recuperar la contraseña y leer y cambiar filas.
// Como el de verdad, cada persona ve solo lo suyo, no devuelve más de 1000 filas y comprueba las claves.
import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const RAIZ = new URL("../../", import.meta.url);
const carpetaLibreria = new URL("js/externos/supabase-js/", RAIZ);
const archivo = readdirSync(carpetaLibreria).find((nombre) => nombre.endsWith(".js"));
/** La librería, tal como la carga el navegador con su etiqueta. */
export const libreria = new Function(`${readFileSync(new URL(archivo, carpetaLibreria), "utf8")}; return supabase;`)();

export const URL_FALSA = "https://falso.test";
export const MAXIMO_FILAS = 1000;
const TABLAS = ["perfiles", "objetivos", "citas", "tareas", "proyectos", "deporte", "suplementos", "skincare", "libros", "renovaciones", "guardados", "compra", "frases", "tableros", "dias", "cuentas", "saldos"];
/** Estas filas se van con la suya, en lugar de quedarse sin enlace. */
const EN_CASCADA = [["saldos", "cuenta_id", "cuentas"]];
const ENLACES = [...EN_CASCADA, ["tareas", "objetivo_id", "objetivos"], ["proyectos", "objetivo_id", "objetivos"], ["guardados", "cita_id", "citas"]];

const responder = (estado, cuerpo, cabeceras = {}) =>
  new Response(estado === 204 ? null : JSON.stringify(cuerpo), { status: estado, headers: { "Content-Type": "application/json", ...cabeceras } });
const fallo = (estado, codigo, mensaje = codigo) => responder(estado, { code: codigo, error_code: codigo, msg: mensaje, message: mensaje });

export function crearServidor() {
  const usuarios = []; // { id, email, password }
  const sesiones = new Map(); // ficha de acceso → { usuario, renovar, caduca }
  const renovables = new Map(); // ficha de renovación → usuario
  const codigos = new Map(); // código del correo → { usuario, reto }
  const datos = Object.fromEntries(TABLAS.map((tabla) => [tabla, []])); // filas con su `user_id`
  const correos = [];
  const pedidas = []; // "GET tareas", "PATCH dias"…
  let reloj = Date.UTC(2027, 0, 1);
  let numero = 0;

  const servidor = {
    datos,
    correos,
    pedidas,
    conectado: true,
    sinTablas: [], // las de una migración que aún no se ha ejecutado
    /** Si devuelve "antes", la petición no llega; si "despues", se aplica pero se pierde la respuesta. */
    cortar: () => null,
    alta(email, password) {
      const usuario = { id: `00000000-0000-4000-8000-${String(usuarios.length + 1).padStart(12, "0")}`, email, password };
      usuarios.push(usuario);
      return usuario;
    },
    /** La sesión deja de valer y no se puede renovar. */
    caducarSesiones() {
      sesiones.clear();
      renovables.clear();
    },
    filas: (tabla, usuario) => datos[tabla].filter((fila) => fila.user_id === usuario.id),
  };

  const marcar = () => new Date((reloj += 7)).toISOString().replace("Z", `${String((numero += 1) % 1000).padStart(3, "0")}+00:00`);
  const abrirSesion = (usuario) => {
    const ficha = `ficha-${(numero += 1)}`;
    const renovar = `renovar-${numero}`;
    sesiones.set(ficha, usuario);
    renovables.set(renovar, usuario);
    return { access_token: ficha, refresh_token: renovar, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: publico(usuario) };
  };
  const publico = ({ id, email }) => ({ id, email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2027-01-01T00:00:00Z" });

  function autenticar(ruta, metodo, busqueda, cuerpo, usuario) {
    if (ruta === "token") {
      const tipo = busqueda.get("grant_type");
      if (tipo === "password") {
        const suyo = usuarios.find(({ email, password }) => email === cuerpo.email && password === cuerpo.password);
        return suyo ? responder(200, abrirSesion(suyo)) : fallo(400, "invalid_credentials");
      }
      if (tipo === "refresh_token") {
        const suyo = renovables.get(cuerpo.refresh_token);
        return suyo ? responder(200, abrirSesion(suyo)) : fallo(400, "refresh_token_not_found");
      }
      const guardado = codigos.get(cuerpo.auth_code);
      const reto = createHash("sha256").update(cuerpo.code_verifier ?? "").digest("base64url");
      if (!guardado || guardado.reto !== reto) return fallo(400, "bad_code_verifier");
      codigos.delete(cuerpo.auth_code);
      return responder(200, abrirSesion(guardado.usuario));
    }
    if (ruta === "recover") {
      const suyo = usuarios.find(({ email }) => email === cuerpo.email);
      if (suyo) {
        const codigo = `codigo-${(numero += 1)}`;
        codigos.set(codigo, { usuario: suyo, reto: cuerpo.code_challenge });
        correos.push({ para: suyo.email, enlace: `${busqueda.get("redirect_to")}?code=${codigo}` });
      }
      return responder(200, {});
    }
    if (ruta === "logout") return responder(204);
    if (!usuario) return fallo(401, "session_not_found");
    if (ruta === "user" && metodo === "PUT") {
      if (cuerpo.password === usuario.password) return fallo(422, "same_password");
      usuario.password = cuerpo.password;
    }
    return responder(200, publico(usuario));
  }

  const encaja = (fila, busqueda) =>
    [...busqueda].every(([columna, regla]) => {
      if (["select", "order", "limit", "offset", "columns"].includes(columna)) return true;
      const [, modo, valor] = /^(\w+)\.(.*)$/s.exec(regla);
      const suyo = String(fila[columna]);
      if (modo === "eq") return suyo === valor;
      if (modo === "gt") return suyo > valor;
      if (modo === "in") return valor.slice(1, -1).split(",").map((uno) => uno.replace(/^"|"$/g, "")).includes(suyo);
      throw new Error(`El servidor de prueba no entiende el filtro ${regla}.`);
    });
  const elegir = (fila, columnas) => {
    const { user_id: dueno, ...resto } = fila;
    return !columnas || columnas === "*" ? { ...resto, user_id: dueno } : Object.fromEntries(columnas.split(",").map((una) => [una, fila[una]]));
  };

  function tratarFilas(tabla, metodo, busqueda, cuerpo, usuario, cabeceras) {
    if (!usuario) return fallo(401, "42501", "permission denied");
    if (!TABLAS.includes(tabla) || servidor.sinTablas.includes(tabla)) return fallo(404, "PGRST205");
    const suyas = () => datos[tabla].filter((fila) => fila.user_id === usuario.id && encaja(fila, busqueda));
    const columnas = busqueda.get("select");
    const devolver = (filas, estado = 200) => responder(estado, filas.slice(0, MAXIMO_FILAS).map((fila) => elegir(fila, columnas)));
    const revisarEnlaces = (fila) => ENLACES.every(([suya, columna, otra]) => suya !== tabla || !fila[columna] || datos[otra].some((una) => una.user_id === usuario.id && una.id === fila[columna]));

    if (metodo === "GET") {
      const filas = suyas().sort((una, otra) => (una.id < otra.id ? -1 : 1));
      const limite = Math.min(Number(busqueda.get("limit") ?? MAXIMO_FILAS), MAXIMO_FILAS);
      const parte = filas.slice(0, limite).map((fila) => elegir(fila, columnas));
      const total = cabeceras.get("prefer")?.includes("count=exact") ? filas.length : "*";
      return responder(200, parte, { "Content-Range": `${parte.length ? `0-${parte.length - 1}` : "*"}/${total}` });
    }
    if (metodo === "POST") {
      const nuevas = (Array.isArray(cuerpo) ? cuerpo : [cuerpo]).map((fila) => structuredClone({ ...fila, user_id: tabla === "perfiles" ? fila.id : (fila.user_id ?? usuario.id) }));
      if (nuevas.some((fila) => fila.user_id !== usuario.id)) return fallo(403, "42501", "row-level security");
      // Como en Postgres, o entran todas o ninguna.
      const ids = [...datos[tabla].filter((fila) => fila.user_id === usuario.id), ...nuevas].map(({ id }) => id);
      if (new Set(ids).size !== ids.length) return fallo(409, "23505", "duplicate key");
      // Tras borrar la cuenta, el permiso del otro dispositivo aún vale un rato, pero ya no puede crear nada.
      if (!usuarios.includes(usuario) || !nuevas.every(revisarEnlaces)) return fallo(409, "23503", "foreign key");
      for (const fila of nuevas) fila.updated_at = marcar();
      datos[tabla].push(...nuevas);
      return devolver(nuevas, 201);
    }
    if (metodo === "PATCH") {
      if (!revisarEnlaces(cuerpo)) return fallo(409, "23503", "foreign key");
      const cambiadas = suyas();
      for (const fila of cambiadas) Object.assign(fila, structuredClone(cuerpo), { updated_at: marcar() });
      return devolver(cambiadas);
    }
    const borradas = suyas();
    datos[tabla] = datos[tabla].filter((fila) => !borradas.includes(fila));
    for (const [suya, columna] of EN_CASCADA.filter(([, , una]) => una === tabla)) {
      datos[suya] = datos[suya].filter((fila) => fila.user_id !== usuario.id || !borradas.some(({ id }) => id === fila[columna]));
    }
    for (const [suya, columna, otra] of ENLACES.filter(([, , una]) => una === tabla)) {
      for (const fila of datos[suya]) if (fila.user_id === usuario.id && borradas.some(({ id }) => id === fila[columna])) Object.assign(fila, { [columna]: null, updated_at: marcar() });
    }
    return devolver(borradas);
  }

  function atender(direccion, metodo, cabeceras, cuerpo) {
    const [, zona, , ...resto] = direccion.pathname.split("/");
    const usuario = sesiones.get(cabeceras.get("authorization")?.replace("Bearer ", "")) ?? null;
    if (zona === "auth") return autenticar(resto.join("/"), metodo, direccion.searchParams, cuerpo, usuario);
    if (resto[0] === "rpc") {
      if (resto[1] !== "borrar_mi_cuenta") return fallo(404, "PGRST202");
      if (!usuario) return fallo(401, "42501", "permission denied");
      usuarios.splice(usuarios.indexOf(usuario), 1);
      for (const tabla of TABLAS) datos[tabla] = datos[tabla].filter((fila) => fila.user_id !== usuario.id);
      return responder(204);
    }
    return tratarFilas(resto[0], metodo, direccion.searchParams, cuerpo, usuario, cabeceras);
  }

  servidor.fetch = async (entrada, opciones = {}) => {
    const direccion = new URL(String(entrada.url ?? entrada));
    const metodo = opciones.method ?? "GET";
    const peticion = `${metodo} ${direccion.pathname.split("/").slice(3).join("/")}`;
    pedidas.push(peticion);
    const corte = servidor.conectado ? servidor.cortar(peticion, direccion) : "antes";
    if (corte === "antes") throw new TypeError("fetch failed");
    const respuesta = atender(direccion, metodo, new Headers(opciones.headers), opciones.body ? JSON.parse(opciones.body) : null);
    if (corte === "despues") throw new TypeError("fetch failed");
    return respuesta;
  };

  /** Para `crearSesion`: la librería de verdad, conectada a este servidor. */
  servidor.cargar = async () => ({
    createClient: (url, clave, opciones) => libreria.createClient(url, clave, { ...opciones, global: { fetch: (...argumentos) => servidor.fetch(...argumentos) } }),
  });
  return servidor;
}
