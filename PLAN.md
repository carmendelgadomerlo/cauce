# Proyecto Cauce: instrucciones para Claude Code

Vas a construir conmigo **Cauce**, una app web de organización personal. Lee todo este documento antes de tocar nada.

## 0. Antes de empezar

1. Comprueba qué hay en la carpeta actual y no borres nada.
2. Guarda este documento como `PLAN.md`, tal cual.
3. Crea un `CLAUDE.md` corto con las reglas del apartado 1, la estructura de carpetas y los comandos del proyecto. Que remita a `PLAN.md` para el detalle.
4. Los logos vienen en `cauce-logo.zip`. Si ya está en la carpeta, descomprímelo en `assets/logo/`. Si no está, pídemelo. **No dibujes otro logo.**
5. Enséñame el plan del primer paso y espera mi visto bueno.

## 1. Cómo quiero que trabajes

- Háblame siempre en español, claro y sin relleno. Estoy aprendiendo desarrollo full stack: explica en pocas frases qué has hecho y por qué.
- Uso Windows 11, VS Code, PowerShell y Git para Windows. Dame los comandos para PowerShell.
- Sigue el orden del apartado 9, paso a paso. Al terminar cada paso, **para**, dime cómo probarlo y espera a que te diga que sigas.
- Un commit pequeño por tarea terminada, con mensaje en español. Haz `push` solo cuando te lo pida.
- No añadas librerías ni herramientas sin preguntarme. Si hay una opción más simple, propónmela.
- Si algo no está claro o es difícil de deshacer, pregunta. No inventes requisitos.
- No digas que algo funciona sin haberlo probado.
- Todos los datos de ejemplo son **inventados**. Nunca pongas datos reales míos en el código, en las pruebas ni en los commits.

## 2. Qué es Cauce

Una app en vez de 20. Organiza la vida **por horas totales, no por horarios**. Cada persona activa solo los módulos que quiere.

- **Lema:** «Si el día se tuerce, tu plan vuelve a su cauce».
- **Tono:** calma y belleza, sin culpa por los días malos. Nada de mensajes de reproche ni rachas perdidas en rojo.
- **Idioma de la interfaz:** español de España, tuteando.
- La app arranca **vacía**: cada persona añade sus datos.

## 3. Tecnología

- HTML, CSS y JavaScript con módulos ES. Sin framework y sin paso de compilación.
- Supabase para login, base de datos y funciones de servidor (Edge Functions), en una región de la UE.
- GitHub Pages para publicar. Usa rutas relativas, porque la web vive en una subcarpeta.
- Web instalable en el móvil: `manifest.webmanifest` y service worker. El service worker guarda solo los archivos de la app, nunca respuestas con datos personales.
- Pruebas de la lógica del plan con `node --test`, sin dependencias.

Estructura orientativa:

```
cauce/
  index.html
  manifest.webmanifest
  sw.js
  assets/logo/  assets/cuadros/  assets/fuentes/
  css/          variables, base, componentes, pantallas
  js/
    app.js      arranque y navegación
    plan/       lógica pura del reparto, sin DOM ni red
    datos/      una interfaz común: almacén local, Supabase y demo
    modulos/    un archivo por módulo
    pantallas/  un archivo por pantalla
  supabase/     migraciones SQL y funciones
  tests/
```

La lógica de `js/plan/` no puede depender del navegador ni de la base de datos. Las pantallas hablan solo con la interfaz de `js/datos/`, para poder cambiar de almacén sin tocarlas.

## 4. Diseño

Estilo inspirado en Monet: un cuadro de fondo distinto cada mes y tarjetas color papel encima.

| Color | Código | Uso |
| --- | --- | --- |
| Ciruela | `#3b3147` | Texto y fondos oscuros |
| Lirio | `#6b557d` | Botones, con texto papel |
| Lavanda | `#c9b8d4` | Zonas suaves |
| Cielo | `#a9bccb` | Guardados y agua |
| Hoja | `#4f6350` | Hecho |
| Girasol | `#e8a94a` | Recolocado, con texto ciruela |
| Amapola | `#d9785f` | Detalles, no texto pequeño |
| Papel | `#faf5ec` | Tarjetas |

- Define los colores como variables CSS.
- Tipografía Italiana solo para el nombre y títulos grandes. Para el resto, Nunito Sans. Guarda las fuentes en el proyecto, no las cargues de otra web.
- Primero móvil (desde 360 px), luego ordenador.
- El texto va siempre sobre tarjetas, nunca directamente sobre el cuadro.
- Contraste mínimo 4,5:1, foco visible, botones de al menos 44 px, todo usable con teclado y respeto a `prefers-reduced-motion`.
- El estado no se indica solo con color: añade icono o texto.
- Cuadros: solo obras de Monet descargadas de museos con acceso abierto, comprobando la licencia de cada una y apuntándola en `assets/cuadros/CREDITOS.md`. Mientras no estén, usa un fondo liso de la paleta. Comprímelos para móvil.

## 5. Pantallas

1. **Entrada:** logo, lema, iniciar sesión, crear cuenta y «Ver demo».
2. **Primeros pasos:** elegir módulos y horas máximas al día.
3. **Hoy:** energía del 1 al 5, tareas con tick, horas previstas y hechas, y avisos de lo recolocado.
4. **Semana:** horas previstas y hechas por objetivo.
5. **Visión:** dibujo y objetivos mensuales, semestrales y anuales. Cada objetivo abre su plan.
6. **Mis módulos:** todos, con interruptor.
7. **Estadísticas:** semana, mes y año.
8. **Ajustes:** horas máximas, calendario, descargar datos y borrar cuenta.

Cada pantalla necesita sus estados: vacía, cargando, con error y con datos.

## 6. Cómo funciona el plan

### Objetivos y tareas

- Un objetivo tiene título, periodo (mensual, semestral o anual), fecha límite, horas totales y prioridad.
- La app reparte las horas que faltan entre los días disponibles hasta la fecha límite. Muestra duraciones, **nunca horas de reloj**.
- Una tarea puede ser **movible** (estudio, proyecto, lectura, deporte) o **de rutina** (agua, suplementos, skincare).
- Las citas del calendario se muestran, pero la app no las mueve.

### Cambio de día

La web no puede ejecutarse sola por la noche. El recálculo se hace **la primera vez que se abre la app en un día nuevo**, según la zona horaria del usuario, y debe cubrir todos los días que haya estado sin abrirse. Si se abre dos veces o en dos dispositivos, no puede duplicar ni mover dos veces la misma tarea.

### Reglas de recolocación

1. Las tareas de rutina sin hacer **no se acumulan**. Un suplemento olvidado ayer nunca aparece doble hoy.
2. Las tareas movibles sin hacer se reparten entre los días que quedan hasta la fecha límite de su objetivo. Si no tienen objetivo, van al primer día con hueco de los 14 siguientes.
3. Nunca se supera el máximo de horas diarias.
4. Orden de reparto: fecha límite más cercana, después prioridad y después antigüedad.
5. Bloques de 30 minutos como mínimo. Una tarea larga se puede partir. La lectura cuenta con la duración estimada que ponga el usuario.
6. Si todo cabe, recoloca sin preguntar y avisa: «He movido 2 h de estudio al jueves». El aviso permite deshacer.
7. Si no cabe antes de la fecha límite, **pregunta** y ofrece opciones con números calculados:
   - Subir las horas diarias: «30 minutos más al día».
   - Mover la fecha: «llegarías el 20 de abril».
   - Reducir el objetivo: cuántas horas quedarían fuera.
   - Dar prioridad a este y aflojar otro, diciendo cuál y cuánto.
8. La app no cambia una fecha, un objetivo ni el máximo diario sin que el usuario lo elija.

El criterio para preguntar es **si todavía se llega a tiempo**, no cuántos días se ha fallado.

### Energía

- Se marca del 1 al 5 una vez al día y es opcional.
- Con al menos 4 semanas y 3 registros por día de la semana, calcula la media de cada día. Antes de eso, reparte sin tener en cuenta la energía.
- Las tareas exigentes van preferentemente a los días altos y las ligeras a los bajos. La fecha límite manda siempre sobre la energía.
- Si hoy se marca 1 o 2, ofrece aligerar el día, sin hacerlo solo.
- Presenta los patrones como observaciones de sus datos, no como certezas ni consejos de salud.

### Pruebas obligatorias

Escribe pruebas para: reparto simple, un día fallado que cabe, varios días sin abrir la app, máximo diario respetado, rutina que no se acumula, objetivo que ya no cabe, dos objetivos que compiten, recálculo repetido sin duplicados, cambio de hora de marzo y octubre, y energía con pocos datos.

## 7. Módulos

Todos se activan y desactivan. Desactivar un módulo oculta sus datos, no los borra.

- **Plan diario:** tareas con tick y horas totales. Siempre activo.
- **Tablero de visión:** el usuario describe lo que quiere y se genera **un** dibujo en acuarela por periodo, con dos repeticiones como máximo. Se crea desde texto, sin subir fotos de personas. Si no se genera, la pantalla funciona igual.
- **Energía:** ver apartado 6.
- **Deporte:** tipo (funcional, fuerza, correr, yoga, otros), días por semana y duración.
- **Agua y suplementos:** vasos de agua y suplementos que añade el usuario. **La app no recomienda suplementos, dosis ni combinaciones.** Puede mostrar fichas informativas con enlace a fuentes oficiales y el aviso de consultar con un profesional sanitario.
- **Skincare:** rutinas de mañana y noche, días de cada paso o modo de aparato y producto que lo acompaña. Sin consejos de tratamiento.
- **Proyectos:** idea, estado, siguiente paso y horas. Se pueden convertir en objetivo.
- **Libros:** pendientes, leyendo y leídos, con páginas al día.
- **Guardados:** se pega un enlace. Un **sitio** lleva zona y estación; un **plan** lleva fecha y se archiva cuando pasa. No extraigas contenido de Instagram automáticamente.
- **Calendario:** Google Calendar en solo lectura. La sincronización en los dos sentidos se hace después y me la consultas antes.
- **Patrimonio:** cuentas con saldos apuntados a mano, total y evolución. Sin conexión con bancos, sin consejos de inversión y con la fecha del último saldo a la vista.
- **Lista de la compra:** hay, se acaba o no hay. Una foto de la despensa propone lo que falta y el usuario confirma cada cosa.
- **Articulación verbal:** ejercicios, grabación y recuento de muletillas. El audio se borra después de transcribirlo.
- **Estadísticas:** cumplimiento por semana, mes y año.
- **Astrología (extra, apagado de inicio):** fase de la luna y frase del día, como entretenimiento. Nunca cambia el plan ni da consejos de salud o dinero.

## 8. Datos y seguridad

Tablas orientativas en Supabase, todas con `id`, `user_id` (salvo `perfiles`, cuyo `id` es el del usuario), `created_at` y `updated_at`:

`perfiles`, `modulos_activos`, `objetivos`, `tareas`, `movimientos`, `habitos`, `registros_habito`, `energia`, `proyectos`, `libros`, `guardados`, `cuentas`, `saldos`, `compra`, `dibujos`.

`movimientos` guarda qué tarea se movió, de qué día a cuál y por qué, para poder avisar, deshacer y no repetir. Enséñame el esquema SQL antes de aplicarlo.

Requisitos:

- **RLS activado en todas las tablas**, con reglas separadas para leer, crear, modificar y borrar. Cada usuario accede solo a sus filas (`(select auth.uid()) = user_id`), y en crear y modificar usa `with check`. Los archivos subidos siguen la misma regla.
- Prueba RLS con dos usuarios de prueba: el usuario B no puede leer, cambiar ni borrar nada del usuario A. Prueba también sin sesión iniciada.
- En el navegador solo puede estar la clave pública de Supabase. Las claves secretas y las de servicios de IA van en los secretos de las Edge Functions, nunca en el repositorio.
- Las Edge Functions comprueban la sesión, validan lo que reciben y limitan el uso por usuario.
- `.gitignore` con `.env` y similares desde el primer commit, y un `.env.example` sin valores.
- Muestra el texto del usuario con `textContent`, nunca con `innerHTML`. En los enlaces, acepta solo `https:` y `http:`.
- No escribas datos personales en la consola, en las URL ni en servicios de analítica.
- Descargar todos los datos en JSON y borrar la cuenta con todo su contenido. Borrar pide confirmación.
- Activa Dependabot y CodeQL en GitHub. Dime los pasos que tenga que hacer yo.
- Usa OWASP y el control 8.28 de la ISO 27001 como guía de código seguro. **No escribas en ningún sitio que la app cumple o está certificada en una ISO.**
- No metas datos reales de salud o dinero hasta que las pruebas de RLS pasen.

Las altas de cuentas, los pagos y las claves los hago yo. Dime qué tengo que crear y dónde pegar cada cosa, y no me pidas claves secretas por el chat.

## 9. Orden de trabajo

Es una sola lista seguida. No empieces un paso sin cerrar el anterior.

**Diseño y maquetación**

1. Repositorio, estructura, `.gitignore`, logo y README inicial.
2. Variables CSS, fuentes y componentes básicos: botón, tarjeta, tarea con tick, interruptor y aviso.
3. Pantalla Hoy, con datos inventados.
4. Resto de pantallas, con datos inventados.
5. Publicar en GitHub Pages.

**Que funcione**

6. Tareas y ticks, guardando en el navegador para probar.
7. Objetivos y reparto de horas, con pruebas.
8. Recolocación, avisos, deshacer y opciones cuando no se llega, con pruebas.
9. Energía.
10. Deporte, agua, suplementos y skincare.
11. Proyectos y libros conectados con el plan.

**Datos y login**

12. Esquema de Supabase, RLS y pruebas con dos usuarios.
13. Login, primeros pasos y paso de los datos del navegador a Supabase, sin duplicar.
14. Descargar datos y borrar cuenta.
15. Demo con una persona inventada, sin registro y sin escribir en Supabase.
16. Web instalable en el móvil. Aquí empiezo a usarla a diario.

**Resto de módulos**

17. Estadísticas.
18. Patrimonio.
19. Guardados.
20. Lista de la compra.
21. Tablero de visión con dibujo.
22. Google Calendar en solo lectura.
23. Agenda de planes del finde, a partir de fuentes públicas que lo permitan.
24. Foto de la despensa.
25. Articulación verbal.
26. Extra de astrología.

Los pasos 21, 24 y 25 usan servicios de pago. Antes de elegir uno, compárame dos o tres con su precio actual y su política de datos.

## 10. Cuándo está terminado un paso

- Hace lo que pide este documento y no rompe lo anterior.
- Las pruebas pasan y no hay errores en la consola.
- Se ve bien a 360 px y en ordenador, y se puede usar con teclado.
- No hay claves ni datos reales en los archivos ni en los commits.
- El README está al día y el commit está hecho.
- Me has dicho cómo probarlo y qué falta, si falta algo.

## 11. README para el portfolio

En español, con: enlace a la demo arriba del todo, qué problema resuelve, capturas con datos inventados, tecnologías, cómo funciona la recolocación, decisiones de diseño y seguridad, cómo ejecutarla en local y qué he aprendido (esa parte la escribo yo).

---

Empieza por el apartado 0. No escribas código de la app todavía.
