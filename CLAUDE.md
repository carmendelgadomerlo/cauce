# Cauce

App web de organización personal por horas totales, no por horarios. El detalle completo (diseño, pantallas, reglas del plan, módulos, seguridad y orden de trabajo) está en [PLAN.md](PLAN.md): lee el apartado que toque antes de empezar cada paso.

## Cómo trabajar

- Habla siempre en español, claro y sin relleno. La autora está aprendiendo desarrollo full stack: explica en pocas frases qué has hecho y por qué.
- Entorno: Windows 11, VS Code, PowerShell y Git para Windows. Da los comandos para PowerShell.
- Sigue el orden del apartado 9 de `PLAN.md`, paso a paso. Al terminar cada paso, **para**, di cómo probarlo y espera a que te digan que sigas.
- Un commit pequeño por tarea terminada, con mensaje en español, en la rama `main`. Haz `push` solo cuando te lo pidan.
- No añadas librerías ni herramientas sin preguntar. Si hay una opción más simple, propónla.
- Si algo no está claro o es difícil de deshacer, pregunta. No inventes requisitos.
- No digas que algo funciona sin haberlo probado.
- Todos los datos de ejemplo son inventados. Nunca pongas datos reales en el código, las pruebas ni los commits.
- Nunca subas claves. `.env` está excluido en `.gitignore` y `.env.example` va sin valores.

## Estructura prevista

Las carpetas se crean cuando tienen su primer archivo.

```
cauce/
  index.html
  componentes.html   muestra de los componentes, con datos inventados
  manifest.webmanifest
  sw.js
  assets/logo/  assets/cuadros/  assets/fuentes/
  css/          variables, base, componentes, pantallas
  js/
    app.js      arranque y navegación
    dom.js      crear elementos con texto seguro, sin innerHTML
    plan/       lógica pura del reparto, sin DOM ni red
    datos/      una interfaz común: almacén local, Supabase y demo
    modulos/    un archivo por módulo
    pantallas/  un archivo por pantalla
  supabase/     migraciones SQL y funciones
  tests/
```

- `js/plan/` no depende del navegador ni de la base de datos.
- Las pantallas hablan solo con la interfaz de `js/datos/`.
- Cada pantalla es una ruta (`#/semana`) de `js/app.js` y se monta con `montarPantalla` de `js/pantallas/comunes.js`, que ya resuelve los estados de carga y error.
- La lista de módulos está solo en `js/modulos/catalogo.js`. Los campos y la validación de cada lista, en `js/modulos/colecciones.js`: de ahí salen sus formularios.
- `js/datos/almacen.js` es la interfaz; `local.js` guarda en el navegador y `demo.js`, en memoria. La demo y los datos propios no se mezclan nunca.
- `js/datos/copia.js` comprueba las copias que se restauran. Si cambias la forma de los datos, actualízalo junto con `crearDatosVacios`.
- `js/plan/rutinas.js` prepara lo que toca cada día sin sumar horas (suplementos y skincare). Cada día guarda su propia lista.
- El mes del calendario se calcula en `js/plan/calendario.js`. Las citas se editan solo en su pantalla; Hoy y Semana las muestran.
- `js/plan/reparto.js` reparte las horas de los objetivos. El plan no se guarda, se calcula; solo se guarda la lista de hoy, en `actividades`.
- `js/plan/recolocacion.js` mueve una vez al día las tareas sin hacer y guarda qué movió, para avisar y deshacer. `js/plan/opciones.js` calcula qué hacer cuando un objetivo no cabe; no cambia nada hasta que se elige.
- `js/plan/energia.js` busca patrones por día de la semana, que `reparto.js` usa si no retrasan nada. `js/plan/aligerar.js` pasa a otros días lo exigente de hoy, solo cuando se pide.
- Un proyecto convertido guarda el `objetivoId` de su objetivo, y sus horas se cambian solo allí. En pausa o terminado, `reparto.js` no las reparte.
- El cuadro del mes lo pone `crearCabecera`, con `js/pantallas/cuadros.js`. Si cambias un cuadro, actualiza `assets/cuadros/CREDITOS.md`.
- Los días se guardan como texto `2026-12-30` y se calculan con `js/plan/fechas.js`.
- Rutas siempre relativas: GitHub Pages publica la web en una subcarpeta.

## Comandos

- **Ver los componentes**: en VS Code, clic derecho en `componentes.html` > «Open with Live Server». No hay compilación.
- **Ver la app**: igual, con `index.html`. No funciona con doble clic, porque usa módulos de JavaScript.
- **Ver los estados de una pantalla**: `index.html?estado=vacia#/semana`; también `cargando` o `error`. Usa la demo y no toca los datos propios.
- **Web publicada**: https://carmendelgadomerlo.github.io/cauce/. GitHub Pages publica la raíz de `main`, así que cada push actualiza la web.
- **Pruebas**: `node --test`. Pásalas antes de cada commit que toque `js/plan/`, `js/datos/` o `js/modulos/`.
