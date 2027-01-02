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
  assets/logo/  assets/cuadros/  assets/deporte/  assets/metas/  assets/laminas/  assets/fuentes/
  css/          variables, base, componentes, pantallas
  js/
    app.js      arranque y navegación
    dom.js      crear elementos con texto seguro, sin innerHTML
    plan/       lógica pura del reparto, sin DOM ni red
    datos/      una interfaz común: almacén local, Supabase y demo
    modulos/    un archivo por módulo
    pantallas/  un archivo por pantalla
  supabase/     migraciones SQL, pruebas de permisos y funciones
  tests/
```

- `js/plan/` no depende del navegador ni de la base de datos.
- Las pantallas hablan solo con la interfaz de `js/datos/`.
- Cada pantalla es una ruta (`#/inicio`) de `js/app.js` y se monta con `montarPantalla` de `js/pantallas/comunes.js`, que ya resuelve los estados de carga y error.
- Inicio se reparte en `inicio.js` (cabecera y orden), `tu-dia.js` (la lista «Hoy», los avisos y lo que no toca), `rutinas.js` (suplementos por momento), `tarjetas.js` (las demás tarjetas) y `paneles.js` (ventanas). Cada módulo con tarjeta va en una zona de `ZONAS` (`catalogo.js`). Las demás secciones salen de `renovaciones.js`, `tablero.js`, `montana.js`, `guardados.js`, `dias.js` y `libros.js`.
- Lo que se configura una vez no se vuelve a preguntar: en Inicio se marca con un toque. La lectura y el siguiente paso de un proyecto se comparten en `lectura.js` y `proyectos.js`.
- Toda acción rápida enseña un mensaje con «Deshacer» (`mostrarMensaje(texto, deshacer)`). Después de cambiar algo, `recargar([data-foco])` vuelve a pintar y conserva el foco.
- La lista de módulos está solo en `js/modulos/catalogo.js`. Los campos y la validación de cada lista, en `js/modulos/colecciones.js`: de ahí salen sus formularios.
- La cuenta es opcional y va por detrás: las pantallas siguen usando el almacén del dispositivo. `js/datos/cuenta.js` lleva cuándo se sincroniza, el primer inicio y la salida; `sincronizar.js` compara con la «base» (la nube de la última vez) y `unir.js` junta los dos lados. Lo que es distinto de la base es lo que falta por subir.
- Un campo nuevo en los datos va también en `js/datos/filas.js`. Lo que la app crea sola cada día usa `crearIdFijo` (`js/plan/ids.js`): con ids al azar, dos dispositivos lo duplicarían.
- Los datos de una cuenta (`cauce:datos:u:ID`) no se mezclan con los de «sin cuenta» (`cauce:datos`). Nunca pruebes contra el proyecto real: usa `tests/ayudas/servidor.js`.
- `js/datos/conexion.js` tiene la URL, la clave pública y los interruptores `ALTAS_ABIERTAS` y `BORRAR_CUENTA_ACTIVO`. La URL está también en la CSP de `index.html`, que no deja usar scripts en línea, atributos `style` ni nada de fuera.
- `js/externos/supabase-js/` es la única librería, tal como viene de npm: no la edites. Para cambiar de versión, mira su `ORIGEN.md`.
- `js/datos/almacen.js` es la interfaz; `local.js` guarda en el navegador y `demo.js`, en memoria. La demo y los datos propios no se mezclan nunca.
- `js/datos/migrar.js` pasa los datos antiguos al formato actual (`VERSION`). `local.js` guarda antes una copia intacta en `cauce:datos:vN`, con la versión que había. `tests/datos/` tiene una copia de cada formato antiguo: no las edites. Nunca se borra nada al migrar.
- Las imágenes propias van en IndexedDB (`js/datos/fotos.js`) y los datos solo guardan su id. Todo lo que añade o borra una pasa por `js/datos/album.js`; los formularios usan `crearCampoFoto` y `guardarConFoto` de `js/pantallas/fotos.js`. Solo JPG, PNG y WebP.
- El tablero es un collage. `js/plan/collage.js` coloca la escena a partir de la semilla, sin DOM, y `js/pantallas/collage.js` la dibuja en un lienzo: el mismo para la pantalla y el PNG. No reordenes sus listas ni cambies cuántos números al azar pide: cambiarían los collages guardados. El dibujo de cada deseo lo consigue `js/modulos/dibujante.js`, que `crearAlmacen` recibe aparte.
- Los dibujos de metas están en `js/modulos/metas.js` y `assets/metas/`: son de Cauce, no los redibujes. Uno nuevo necesita su versión en `assets/metas/acuarela/` (WebP de 960 × 720), porque no se usan filtros SVG. Si cambias las palabras clave, pasa `tests/metas.test.js`. Las láminas (`js/modulos/laminas.js`) van bajo los deseos sin dibujo y en los huecos; si añades una, ponla también en `assets/laminas/CREDITOS.md`. En una pieza, `foto` guarda el id del dibujo, de la lámina o de la imagen propia. `conseguida` se calcula al leer, no se guarda.
- `js/datos/copia.js` comprueba las copias que se restauran, también las antiguas. Si cambias la forma de los datos, actualízalo junto con `crearDatosVacios`, la demo y la migración.
- `js/plan/rutinas.js` prepara lo que toca cada día sin sumar horas (suplementos y skincare). Cada día guarda su propia lista. Lo que va por semana lleva `porSemana` y no cuenta como previsto.
- En Inicio nada sale dos veces: un recordatorio está en «Hoy» o en «Para no tenerlo en la cabeza» (`recordatoriosDeInicio`).
- El cuadro del mes va de fondo en toda la app. El texto que cae directamente sobre él usa `--color-texto`. `--fondo-tarjeta` es un degradado: va en `background`. El lirio y la hoja son para rellenos y bordes; el texto usa `--color-enlace` y `--color-hecho-texto`. En el móvil las tarjetas no llevan desenfoque.
- `tests/contraste.test.js` comprueba 4,5:1 con los colores medidos de cada cuadro (`tests/ayudas/colores-cuadros.json`). Si cambias un cuadro, mídelo otra vez con `tests/ayudas/medir-cuadros.js`. El mes que no llegue lleva su propio velo en `VELOS`, y su encuadre en las cabeceras está en `ENCUADRES` (`cuadros.js`).
- La letra de los textos es Jost y la de los títulos, Italiana. Nada baja de 14 px.
- Los números y las barras de Estadísticas los mueve `js/pantallas/contar.js`, una vez al entrar.
- `js/pantallas/dibujos.js` pone el vaso y la figura de deporte. Las figuras de `assets/deporte/` son de la autora: no las redibujes.
- El mes del calendario se calcula en `js/plan/calendario.js`. `js/plan/ics.js` crea los archivos para el calendario del móvil.
- «Recordatorios» se llama `renovaciones` en los datos y en el código, para no cambiar el formato. Su fecha puede ser `null`.
- «Mi dinero»: `js/plan/dinero.js` calcula (siempre en céntimos enteros), `js/datos/dinero.js` guarda y `js/pantallas/dinero*.js` lo enseña. Un importe se pinta solo con `crearCifra` (`js/pantallas/cifras.js`), para que al ocultar las cifras no quede en la página. Ningún importe va en mensajes, errores, `title` ni `aria-label`.
- Una tabla nueva va también en `TABLAS_NUEVAS` (`js/datos/filas.js`): si a la nube le falta, lo demás se sincroniza igual.
- Una tarea puede durar 0 minutos («sin tiempo»): no suma horas y se cuenta aparte.
- `js/plan/renovaciones.js` calcula las fechas que se repiten desde la prevista, y `js/plan/montana.js`, el avance y las banderas. `js/plan/apuntes.js` suma minutos y páginas en la actividad del plan, para no contar dos veces.
- «Tus días» se calcula en `js/plan/resultados.js`, que guarda el resultado de cada día al terminar (`datos.resultados`). `datos.animo` son solo los colores elegidos a mano y mandan. Un módulo nuevo que se marque a diario se añade a `MEDIDAS`. No enseñes porcentajes ni rachas.
- Las frases de `js/modulos/frases.js` vienen de una lista revisada. No añadas frases ni autores de memoria.
- `js/plan/reparto.js` reparte las horas de los objetivos. El plan no se guarda, se calcula; solo se guarda la lista de hoy, en `actividades`.
- `js/plan/recolocacion.js` mueve una vez al día las tareas sin hacer y guarda qué movió, para avisar y deshacer. `js/plan/opciones.js` calcula qué hacer cuando un objetivo no cabe; no cambia nada hasta que se elige.
- `js/plan/energia.js` busca patrones por día de la semana, que `reparto.js` usa si no retrasan nada. `js/plan/aligerar.js` pasa a otros días lo exigente de hoy, solo cuando se pide.
- Un proyecto convertido guarda el `objetivoId` de su objetivo, y sus horas se cambian solo allí. En pausa o terminado, `reparto.js` no las reparte.
- El cuadro del mes lo pone `crearCabecera`, con `js/pantallas/cuadros.js`. Si cambias un cuadro, actualiza `assets/cuadros/CREDITOS.md` y `js/pantallas/creditos.js`. El velo ciruela no baja de 0,66 bajo el texto.
- Los días se guardan como texto `2026-12-30` y se calculan con `js/plan/fechas.js`.
- `supabase/migrations/` tiene el esquema. Una migración ya aplicada no se edita: se añade otra. Una tabla nueva necesita RLS, sus cuatro reglas, los permisos y una fila en `supabase/pruebas/rls.sql`. Un campo nuevo en los datos necesita su columna: lo vigila `tests/esquema.test.js`.
- Rutas siempre relativas: GitHub Pages publica la web en una subcarpeta.

## Comandos

- **Ver los componentes**: en VS Code, clic derecho en `componentes.html` > «Open with Live Server». No hay compilación.
- **Ver la app**: igual, con `index.html`. La CSP bloquea la recarga automática de Live Server: recarga con F5. No funciona con doble clic, porque usa módulos de JavaScript.
- **Ver los estados de una pantalla**: `index.html?estado=vacia#/inicio`; también `cargando` o `error`. Usa la demo y no toca los datos propios.
- **Web publicada**: https://carmendelgadomerlo.github.io/cauce/. GitHub Pages publica la raíz de `main`, así que cada push actualiza la web.
- **Pruebas de pantallas**: `tests/pantallas.test.js` pinta todas las rutas y `tests/pulsar-*.test.js` pulsa todos sus botones, con un navegador mínimo en `tests/ayudas/`. Una ruta nueva se recorre sola; añádela también a un `pulsar-*`. No sustituyen a mirarlo en el navegador.
- **Pruebas de permisos**: pegar `supabase/pruebas/rls.sql` en el SQL Editor de Supabase. Si algo falla, dice «FALLO». No deja nada guardado.
- **Pruebas**: `node --test`. Pásalas antes de cada commit que toque `js/`.
