// Navegador mínimo para las pruebas de pantallas. Solo tiene lo que usa la app.
// Como en un navegador real, lo que se añade y no es un elemento se convierte en texto: así un
// error se ve igual que lo vería una persona, como «[object Object]», «undefined» o «false».

class Nodo {
  constructor() {
    this.parentElement = null;
    this.childNodes = [];
    this.oyentes = {};
  }
  get isConnected() {
    return this === document || Boolean(this.parentElement?.isConnected);
  }
  get textContent() {
    return this.childNodes.map((hijo) => hijo.textContent).join("");
  }
  set textContent(texto) {
    this.replaceChildren(...(String(texto) ? [texto] : []));
  }
  get children() {
    return this.childNodes.filter((hijo) => hijo instanceof Elemento);
  }
  get lastChild() {
    return this.childNodes.at(-1) ?? null;
  }
  #preparar(hijos) {
    return hijos.map((hijo) => {
      const nodo = hijo instanceof Nodo ? hijo : new Texto(String(hijo));
      nodo.remove();
      nodo.parentElement = this;
      return nodo;
    });
  }
  append(...hijos) {
    this.childNodes.push(...this.#preparar(hijos));
  }
  prepend(...hijos) {
    this.childNodes.unshift(...this.#preparar(hijos));
  }
  replaceChildren(...hijos) {
    for (const hijo of [...this.childNodes]) hijo.remove();
    this.append(...hijos);
  }
  replaceWith(...otros) {
    const padre = this.parentElement;
    const nuevos = padre.#preparar(otros);
    padre.childNodes.splice(padre.childNodes.indexOf(this), 1, ...nuevos);
    this.parentElement = null;
  }
  remove() {
    if (!this.parentElement) return;
    const hermanos = this.parentElement.childNodes;
    hermanos.splice(hermanos.indexOf(this), 1);
    this.parentElement = null;
  }
  contains(otro) {
    for (let nodo = otro; nodo; nodo = nodo.parentElement) if (nodo === this) return true;
    return false;
  }
  addEventListener(tipo, accion) {
    (this.oyentes[tipo] ??= []).push(accion);
  }
  removeEventListener(tipo, accion) {
    this.oyentes[tipo] = (this.oyentes[tipo] ?? []).filter((una) => una !== accion);
  }
  dispatchEvent(evento) {
    const { type: tipo } = evento;
    Object.defineProperty(evento, "target", { value: this, configurable: true });
    for (let nodo = this; nodo; nodo = evento.bubbles ? nodo.parentElement : null) {
      for (const accion of nodo.oyentes[tipo] ?? []) accion.call(nodo, evento);
    }
    return !evento.defaultPrevented;
  }
  *recorrer() {
    for (const hijo of this.children) {
      yield hijo;
      yield* hijo.recorrer();
    }
  }
  querySelectorAll(selector) {
    const partes = selector.split(",").map((parte) => parte.trim());
    return [...this.recorrer()].filter((elemento) => partes.some((parte) => elemento.matches(parte)));
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

class Texto extends Nodo {
  constructor(texto) {
    super();
    this.texto = texto;
  }
  get textContent() {
    return this.texto;
  }
}

const enKebab = (nombre) => `data-${nombre.replace(/[A-Z]/g, (letra) => `-${letra.toLowerCase()}`)}`;

export class Elemento extends Nodo {
  constructor(etiqueta) {
    super();
    this.tagName = etiqueta.toUpperCase();
    this.atributos = new Map();
    this.style = { setProperty: (nombre, valor) => (this.style[nombre] = String(valor)) };
    this.dataset = new Proxy({}, {
      get: (_, nombre) => this.getAttribute(enKebab(nombre)) ?? undefined,
      set: (_, nombre, valor) => (this.setAttribute(enKebab(nombre), valor), true),
    });
    this.classList = {
      add: (...clases) => this.setAttribute("class", [this.getAttribute("class"), ...clases].filter(Boolean).join(" ")),
      contains: (clase) => (this.getAttribute("class") ?? "").split(" ").includes(clase),
      toggle: () => {},
    };
    this.files = [];
  }
  setAttribute(nombre, valor) {
    this.atributos.set(nombre, String(valor));
  }
  getAttribute(nombre) {
    return this.atributos.get(nombre) ?? null;
  }
  removeAttribute(nombre) {
    this.atributos.delete(nombre);
  }
  matches(selector) {
    const [, etiqueta, id, clases, atributos] = /^([a-z0-9]*)(#[\w-]+)?((?:\.[\w-]+)*)((?:\[[^\]]+\])*)$/.exec(selector) ?? assertSelector(selector);
    return (
      (!etiqueta || this.tagName === etiqueta.toUpperCase()) &&
      (!id || this.id === id.slice(1)) &&
      clases.split(".").filter(Boolean).every((clase) => this.classList.contains(clase)) &&
      [...atributos.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([, nombre, valor]) => this.atributos.has(nombre) && (valor === undefined || this.getAttribute(nombre) === valor))
    );
  }
  get id() {
    return this.getAttribute("id") ?? "";
  }
  get value() {
    if (this.tagName === "SELECT") return this.elegido ?? this.querySelector("option")?.value ?? "";
    return this.getAttribute("value") ?? (this.tagName === "OPTION" ? this.textContent : "");
  }
  set value(valor) {
    // Como en el navegador: un desplegable no acepta un valor que no tiene.
    if (this.tagName === "SELECT") this.elegido = this.querySelectorAll("option").some((una) => una.value === String(valor)) ? String(valor) : "";
    else this.setAttribute("value", valor);
  }
  get hash() {
    return this.getAttribute("href")?.replace(/^[^#]*/, "") ?? "";
  }
  focus() {
    if (this.isConnected && !this.disabled) document.activeElement = this;
  }
  click() {
    if (this.disabled) return;
    if (this.type === "checkbox") this.checked = !this.checked;
    this.dispatchEvent(new Event("click", { bubbles: true, cancelable: true }));
    if (this.type === "checkbox" || this.type === "radio") this.dispatchEvent(new Event("change", { bubbles: true }));
  }
  /** Aquí no se dibuja: el lienzo da una imagen vacía. */
  toBlob(resolver) {
    resolver(new Blob([]));
  }

  showModal() {
    this.setAttribute("open", "");
  }
  close() {
    if (!this.atributos.has("open")) return;
    this.removeAttribute("open");
    // Como en un navegador: el aviso llega después de terminar lo que se estaba haciendo.
    queueMicrotask(() => this.dispatchEvent(new Event("close")));
  }
  setCustomValidity(texto) {
    this.validez = texto;
  }
  // La geometría de un SVG no se comprueba: basta con que haya números.
  getTotalLength() {
    return 100;
  }
  getPointAtLength(largo) {
    return { x: largo, y: largo };
  }
  scrollIntoView() {}
  scrollTo() {}
}
const assertSelector = (selector) => {
  throw new Error(`El navegador de prueba no entiende el selector ${selector}.`);
};
// Atributos que también son propiedades: los de sí o no, y los de texto.
for (const nombre of ["checked", "disabled", "hidden", "required"]) {
  Object.defineProperty(Elemento.prototype, nombre, {
    get() {
      return this.atributos.has(nombre);
    },
    set(valor) {
      if (valor) this.setAttribute(nombre, "");
      else this.removeAttribute(nombre);
    },
  });
}
for (const nombre of ["type", "href", "src", "title", "placeholder"]) {
  Object.defineProperty(Elemento.prototype, nombre, {
    get() {
      return this.getAttribute(nombre) ?? "";
    },
    set(valor) {
      this.setAttribute(nombre, valor);
    },
  });
}

let document;

/** localStorage en memoria. `claves` es solo para las pruebas. */
export function crearMemoria() {
  const mapa = new Map();
  return {
    get length() {
      return mapa.size;
    },
    key: (indice) => [...mapa.keys()][indice] ?? null,
    getItem: (clave) => mapa.get(clave) ?? null,
    setItem: (clave, valor) => void mapa.set(clave, String(valor)),
    removeItem: (clave) => void mapa.delete(clave),
    claves: () => [...mapa.keys()],
  };
}

/** Pone en marcha el navegador de prueba, con la barra y las zonas de `index.html`. */
export function abrirNavegador() {
  document = new Nodo();
  const crear = (etiqueta, atributos = {}, ...hijos) => {
    const elemento = new Elemento(etiqueta);
    for (const [nombre, valor] of Object.entries(atributos)) elemento.setAttribute(nombre, valor);
    elemento.append(...hijos);
    return elemento;
  };
  document.createElement = (etiqueta) => new Elemento(etiqueta);
  document.createElementNS = (_, etiqueta) => new Elemento(etiqueta);
  document.body = crear("body");
  document.append(document.body);
  document.body.append(
    crear("nav", { class: "navegacion" }, ...["inicio", "calendario", "vision", "mas"].map((ruta) => crear("li", {}, crear("a", { href: `#/${ruta}` }, ruta)))),
    crear("p", { class: "cinta-demo" }),
    crear("div", { class: "aviso-cuenta" }),
    crear("main", { id: "pantalla" }),
    crear("div", { id: "mensajes" }),
    crear("div", { id: "errores" }),
  );
  document.activeElement = document.body;

  const ventana = new Nodo();
  let direccion = "";
  const location = {
    search: "",
    pathname: "/cauce/",
    origin: "https://app.test",
    replace: (hash) => ir(hash),
    get hash() {
      return direccion;
    },
    // Como en un navegador: cambiarla desde el código avisa después.
    set hash(hash) {
      if (hash !== direccion) queueMicrotask(() => ir(hash));
      direccion = hash;
    },
  };
  /** Cambia de dirección y avisa, como hace el navegador. */
  const ir = (hash) => {
    direccion = hash;
    ventana.dispatchEvent(new Event("hashchange"));
  };
  const esperarDeVerdad = globalThis.setTimeout;
  Object.assign(globalThis, {
    document,
    location,
    history: { replaceState: (_, __, nueva) => void ((location.search = ""), (direccion = nueva.replace(/^[^#]*/, ""))) },
    window: Object.assign(ventana, { scrollTo() {} }),
    addEventListener: ventana.addEventListener.bind(ventana),
    removeEventListener: ventana.removeEventListener.bind(ventana),
    localStorage: crearMemoria(),
    sessionStorage: crearMemoria(),
    matchMedia: () => ({ matches: true, addEventListener() {} }), // Con menos movimiento.
    requestAnimationFrame: (accion) => esperarDeVerdad(accion, 0),
    // Los mensajes que se van solos no deben alargar las pruebas.
    setTimeout: (accion, tiempo) => esperarDeVerdad(accion, tiempo).unref(),
  });
  return { ir };
}
