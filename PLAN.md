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
- «Empezar con mis datos» arranca **vacía**: cada persona añade los suyos. «Ver demo» usa datos inventados. No se mezclan nunca.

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

Profesional, sereno e intuitivo. **El color lo pone el cuadro de Monet de cada mes**; el resto es neutro y la paleta se usa solo cuando significa algo. En Inicio se ve todo de un vistazo y cada cosa se configura en su apartado.

| Color | Código | Uso |
| --- | --- | --- |
| Ciruela | `#3b3147` | Texto y fondos oscuros |
| Lirio | `#6b557d` | Único color de acción, con texto nata |
| Lavanda | `#c9b8d4` | Botones desactivados |
| Cielo | `#a9bccb` | Agua y citas |
| Hoja | `#4f6350` | Hecho |
| Girasol | `#e8a94a` | Aviso cercano, en poca superficie y con texto ciruela |
| Amapola | `#d9785f` | Detalles, no texto pequeño |
| Papel | `#faf5ec` | Texto sobre los cuadros |
| Marfil | `#f3eee9` | Fondo general |
| Nata | `#fffdf9` | Tarjetas, con borde fino y sin sombra |
| Bien | `#7f9fb8` | Solo en «Tus días» |

- Define los colores como variables CSS.
- Tipografía Italiana para el nombre y los títulos. Para el resto, Jost, nunca por debajo de 14 px y con las cifras alineadas. Guarda las fuentes en el proyecto, no las cargues de otra web.
- Primero móvil (desde 360 px), luego ordenador.
- El logo solo aparece en la portada, en la Entrada y como icono de la app.
- La cabecera lleva el cuadro del mes a todo lo ancho. En Inicio mide 240 px de alto en el ordenador y unos 208 en el móvil; en las demás pantallas es más baja. Cada cuadro tiene su encuadre, con lo más luminoso a la derecha. En Calendario, el cuadro va en el mes que se está mirando.
- El texto de la cabecera va sobre el cuadro con un velo ciruela que nunca baja de 0,66 bajo las letras y desaparece hacia la derecha. El resto va en tarjetas de cristal, y los formularios y ventanas, sobre fondo opaco. Una prueba comprueba 4,5:1 con los colores reales de los 12 cuadros.
- Animaciones cortas y con sentido. Con `prefers-reduced-motion`, ninguna.
- Contraste mínimo 4,5:1, foco visible en botones, enlaces y campos, botones de al menos 44 px, todo usable con teclado y respeto a `prefers-reduced-motion`.
- Al cambiar de pantalla, el foco pasa al título para el teclado y los lectores, pero el título no lleva recuadro.
- El estado no se indica solo con color: añade icono o texto.
- Cuadros: uno por mes y otro para la Entrada. Solo obras de Monet de colecciones con acceso abierto, como el Met, la National Gallery de Washington o el Art Institute of Chicago. Antes de descargar nada, enséñame la lista con título, museo, enlace y licencia. Después se apuntan en `assets/cuadros/CREDITOS.md`. Van comprimidos para móvil.

## 5. Pantallas

La barra tiene cuatro apartados: **Inicio, Calendario, Visión y Más**. Las direcciones antiguas (`#/hoy`, `#/semana`, `#/configurar` y `#/renovaciones`) llevan a las nuevas.

1. **Portada:** el río del logo se dibuja solo sobre el cuadro de la Entrada. Dura menos de 1,8 s, una vez por sesión, y se salta con un toque o una tecla. No sale con `prefers-reduced-motion`.
2. **Entrada:** logo, lema, «Empezar con mis datos», «Ver demo», iniciar sesión y crear cuenta.
3. **Primeros pasos:** nombre (opcional), módulos y horas máximas al día.
4. **Inicio**, en este orden:
   - Cabecera baja, de unos 170 px: el saludo en una línea, la frase del día debajo y la fecha a la derecha. La frase no se repite hasta agotar la lista; si es larga, el resto sale al tocarla.
   - **Hoy:** una sola lista con todo lo que toca, cada cosa con su tick: las citas arriba, por hora, y después deporte, tareas, horas de objetivos, tomas y recordatorios. Con más de siete, «Ver los que faltan». Los suplementos del mismo momento van juntos y se abren para verlos uno a uno; marcarlos todos se pregunta antes. Al lado, **energía y agua**, y los avisos de lo recolocado y de lo que no cabe. A 1280 × 800 se ve sin desplazarse.
   - **Debajo:** libro, skincare, proyectos y compra. **Lo configurado una vez se marca con un toque**, con «Deshacer», y no se vuelve a preguntar. El icono de ajustes abre su apartado. El orden se cambia en Mis módulos, dentro de cada zona.
   - **Para no tenerlo en la cabeza:** los cinco próximos recordatorios que aún no tocan, y añadir uno en una línea.
   - **Tu tablero** (el collage en pequeño), **Tu montaña**, **Tus días**, **Tu estantería** y **Por si te apetece** (guardados). Al final, en una línea, lo que hoy no toca y lo que falta por configurar.
5. **Calendario:** pestañas Mes y Semana. En el mes, cada día puede llevar cita, recordatorio y trabajo programado, con formas distintas y leyenda. Las citas y los recordatorios se descargan como `.ics`, sin la nota salvo que se elija.
6. **Visión:** dos pestañas, Mi tablero y Mi montaña. Las dos abren en el año y se pueden cambiar al semestre. Debajo de la montaña van los objetivos en lista; cada uno abre su plan.
7. **Mis módulos:** todos, con interruptor. Los activos llevan un botón «Configurar».
8. **Apartado de un módulo:** lo de hoy y su configuración, para añadir, editar, ordenar y borrar. Libros, Recordatorios, Guardados, Mi dinero y la lista de la compra tienen su propia pantalla.
9. **Estadísticas:** semana, mes y año, y el año entero de «Tus días».
10. **Ajustes:** nombre, frases, horas máximas, qué hacer cuando no da tiempo, calendario, descargar datos (con o sin imágenes), restaurar una copia y borrar cuenta.
11. **Créditos:** cuadros, láminas, museos, dibujos propios, tipografías y sus licencias.

Inicio se construye con lo que el usuario ha configurado y muestra solo los módulos activos. Las tareas y los objetivos se pueden añadir, editar y borrar. Borrar pide siempre confirmación.

Cada pantalla necesita sus estados: vacía, cargando, con error y con datos.

## 6. Cómo funciona el plan

### Objetivos y tareas

- Un objetivo tiene título, periodo (mensual, semestral o anual), fecha límite, prioridad y, si se conocen, horas totales. Si no se conocen, puede llevar horas por semana.
- Las horas hechas las cuenta la app con lo que se marca. En deporte, libros y proyectos también se puede apuntar cuánto se lleva **hoy en total**; va a la misma actividad del plan, así que no se cuenta dos veces.
- Un objetivo se puede marcar como conseguido. Entonces ya no se reparten sus horas.
- La app reparte las horas que faltan entre los días disponibles hasta la fecha límite. Las reparte parejas, en bloques de 30 minutos como mínimo; si hay menos bloques que días, van en los primeros. El reparto se calcula cada vez a partir de lo hecho, así que lo no hecho vuelve a repartirse solo. Un objetivo con horas por semana reparte cada semana su parte, y lo que no se hizo no pasa a la siguiente. Si no tiene ni unas ni otras, la app solo cuenta las hechas. Muestra duraciones, **nunca horas de reloj**. La única excepción son las citas.
- Una tarea puede ser **movible** (estudio, proyecto, lectura, deporte) o **de rutina** (agua, suplementos, skincare). Las de rutina salen de la configuración de su módulo y no suman horas.
- Una tarea puede no tener duración. Entonces no suma horas y se cuenta aparte: «quedan 2 h y 3 tareas sin tiempo».
- Las citas se muestran, pero la app no las mueve.

### Cambio de día

La web no puede ejecutarse sola por la noche. El recálculo se hace **la primera vez que se abre la app en un día nuevo**, según la zona horaria del usuario, y debe cubrir todos los días que haya estado sin abrirse. Si se abre dos veces o en dos dispositivos, no puede duplicar ni mover dos veces la misma tarea.

### Reglas de recolocación

1. Las tareas de rutina sin hacer **no se acumulan**. Un suplemento olvidado ayer nunca aparece doble hoy.
2. Las tareas movibles sin hacer se reparten entre los días que quedan hasta la fecha límite de su objetivo. Si no tienen objetivo, van al primer día con hueco de los 14 siguientes, contando hoy. Mover una tarea nunca hace que otro objetivo deje de llegar a tiempo.
3. Nunca se supera el máximo de horas diarias.
4. Orden de reparto: fecha límite más cercana, después prioridad y después antigüedad.
5. Bloques de 30 minutos como mínimo. Una tarea larga se parte solo si no cabe entera en ningún día. La lectura va por páginas y no suma horas.
   - En Ajustes se elige qué hacer cuando no da tiempo: **Seguir otro día** (se puede partir) o **Solo tareas completas**. Cada tarea puede llevar su propia regla.
   - Si una tarea completa dura más que el máximo diario, no se mueve: se ofrece partirla, cambiar su duración o ampliar solo ese día.
   - «Dejar a medias» guarda lo hecho y pasa el resto a otro día.
   - Las tareas sin duración pasan a hoy, sin ocupar horas.
6. Si todo cabe, recoloca sin preguntar y avisa: «He movido 2 h de estudio al jueves». El aviso permite deshacer; las tareas vuelven a pendientes y ese día no se mueven otra vez.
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
- Es exigente lo que lleva marcada la casilla «Requiere concentración», en tareas y objetivos. Sin marcar, cuenta como ligero.
- Un día es alto o bajo si su media se aparta medio punto de la media general.
- Las tareas exigentes van preferentemente a los días altos y las ligeras a los bajos. La fecha límite manda siempre sobre la energía.
- Si hoy se marca 1 o 2, ofrece aligerar el día, sin hacerlo solo: pasa a otros días lo exigente sin hacer que quepa sin retrasar ningún objetivo. Se puede deshacer.
- Presenta los patrones como observaciones de sus datos, no como certezas ni consejos de salud.

### Pruebas obligatorias

Escribe pruebas para: reparto simple, un día fallado que cabe, varios días sin abrir la app, máximo diario respetado, rutina que no se acumula, objetivo que ya no cabe, dos objetivos que compiten, recálculo repetido sin duplicados, cambio de hora de marzo y octubre, y energía con pocos datos.

## 7. Módulos

Todos se activan y desactivan, salvo el plan diario. Desactivar un módulo oculta sus datos, no los borra. Al activar uno sin configurar, la app ofrece configurarlo.

- **Plan diario:** tareas con tick y horas totales. Siempre activo.
- **Mi tablero:** lo que se quiere conseguir, en un collage por año y otro por semestre.
  - **Se escribe y sale hecho.** «¿Qué quieres para 2027?» pide un deseo por línea, de uno a seis, y también trae objetivos que ya existan. «Crear mi vision board» monta el collage entero: papel rasgado, cintas con el nombre y una nota con el año, sobre un cuadro.
  - Cada deseo se asocia a un dibujo de `assets/metas/` por sus palabras, en el dispositivo y admitiendo faltas. Si no encaja con ninguno, no se inventa: va escrito sobre una pintura. Los huecos que sobran llevan fragmentos de pinturas de dominio público.
  - «Otra composición» lo recoloca: hay seis. Se guarda la semilla, así que sale siempre igual. «Guardar como imagen» crea en el dispositivo un PNG de 1600 × 2000, idéntico a la pantalla.
  - Al tocar un trozo se cambia el dibujo, la etiqueta o el objetivo, se pone una imagen propia, con el aviso «Mejor sin fotos de personas, y menos de niños», se convierte en objetivo o se quita.
  - Debajo van los deseos en texto, para lectores de pantalla y para leerlos enteros, con los conseguidos señalados.
  - En diciembre se puede empezar el del año o el semestre que viene. Los anteriores solo se miran.
  - Los tableros de antes se convierten sin perder piezas ni textos. Con más de seis, hay segunda página.
  - Conseguir el dibujo de un deseo está separado de montar el collage, por si más adelante viene de otro sitio (paso 24). Hoy no se llama a ningún servicio.
- **Mi montaña:** una montaña en SVG para el semestre y otra para el año. Una persona sube hacia el sol y cada objetivo es una bandera, por fecha límite; si hay muchas, se agrupan. La altura es la media del avance de los objetivos del periodo: horas hechas entre totales o, sin horas, 0 o 1 según esté conseguido. Si se añade una meta y el avance baja, se explica sin sensación de fracaso. Un objetivo conseguido se puede volver a poner en marcha; si lo está por sus horas, se pregunta cuántas más hacen falta. El dibujo en acuarela con IA queda como extra opcional: desde texto, sin fotos de personas y con dos repeticiones como máximo.
- **Energía:** ver apartado 6.
- **Deporte:** tipo (funcional, fuerza, correr, yoga, otros), días por semana y duración. En Inicio sale una figura, la de hoy o la del próximo día. Cada persona elige «Mujer», «Hombre» o «Sin dibujo»: es solo una preferencia de dibujo y no se usa para nada más.
- **Agua:**
  - El usuario elige su objetivo de vasos. **La app no recomienda cantidades** ni propone un número inicial.
  - En Inicio, un vaso se llena con los que se beben, con + y −. En su apartado hay una gota por vaso. Al tocarla se llena y muestra un tick; al volver a tocarla se deshace. Lleva el texto «3 de 6 vasos».
  - Una planta en SVG pasa de tener sed a estar frondosa según los vasos. Nunca aparece muerta ni con mensajes de culpa. Al llegar al objetivo, la app no anima a beber más.
  - Cada día empieza de cero. En Estadísticas no cuentan los días en que no se abrió la app, porque no se sabe qué pasó. La animación respeta `prefers-reduced-motion`.
- **Suplementos:**
  - De cada uno: nombre, días de la semana, nota libre y una o varias tomas al día, cada una con su momento o su hora.
  - Opcional: cuántas tomas quedan en el bote. Entonces crea un recordatorio para comprar más, con la antelación elegida.
  - Un tick independiente por toma, con la hora en que se marcó, para no tomarlo dos veces por error. Esa hora es un registro, no una planificación.
  - Al desmarcar uno, la app recuerda a qué hora se había marcado, por si ha sido sin querer.
  - Los olvidados no se acumulan.
  - **La app no recomienda suplementos, dosis ni combinaciones.** Puede mostrar fichas informativas con enlace a fuentes oficiales y el aviso de consultar con un profesional sanitario.
- **Skincare:**
  - Rutinas de mañana y de noche formadas por pasos. De cada paso: qué se hace, producto, aparato y modo opcionales, cuándo (mañana, noche o las dos) y frecuencia: todos los días, días concretos o veces por semana.
  - Lo que va por semana sale cada día con su cuenta, «1 de 2 esta semana», hasta completarla. No se acumula, no lo marca «Marcar todo» y no cuenta como sin hacer.
  - Solo salen los pasos que tocan, con un tick por paso, el recuento «2 de 3» y un botón «Marcar todo».
  - Sin consejos de tratamiento.
- **Proyectos:** idea, estado, siguiente paso y horas. Al marcar el paso, pregunta cuál es el próximo y guarda los hechos. Se pueden convertir en objetivo, que reparte sus horas; el proyecto sigue en su lista y enlaza a él. En pausa o terminado, no se reparten.
- **Libros:** pendientes, leyendo y leídos, con páginas al día. Autor, páginas totales y página actual son opcionales. Se ven de lomo en una balda, dibujados con CSS y siempre iguales para el mismo libro. Se puede poner una foto propia de la portada; la app no las busca en internet. Al llegar a la última página, pregunta si pasa a leídos.
- **Recordatorios** (en los datos, `renovaciones`):
  - Lo que caduca, se repite, tiene un plazo o no se quiere olvidar: nombre, categoría, fecha o periodo (o ninguna, si aún no se sabe), repetición, una sola antelación, importe opcional y nota.
  - Desde el día de la antelación sale en «Hoy», hasta que se hace o se elige «Más tarde». No cuenta horas.
  - «Más tarde» lo quita de Inicio hasta el día elegido, sin cambiar su fecha.
  - Al terminar uno de «Pedir cita», ofrece crearla en el calendario. Al comprar un suplemento, pregunta cuántas tomas trae.
  - «Hecho» lo guarda en el historial. Si se repite, propone la siguiente, calculada desde la fecha prevista, y deja cambiarla. Se puede deshacer.
  - La app no inventa plazos legales: las plantillas solo ponen nombre y categoría.
  - Sin campos para números de DNI, tarjetas, pólizas ni contraseñas, y con un aviso para no guardarlos.
  - No hay mensajes ni notificaciones: sale en Inicio al abrir la app. Para lo demás está el `.ics`, en su apartado.
- **Tus días:** cada día se colorea solo según lo hecho. Cada módulo con algo previsto pesa lo mismo. **Casi todo** desde el 75 %, **buena parte** desde el 40 % y **algo** por debajo; sin nada apuntado o previsto, neutro. Lo aplazado, lo aligerado y lo pasado a otro día no resta. Al terminar el día se guarda su resultado, y cambiar la configuración después no lo altera. La persona puede poner otro color, hoy y los 7 días anteriores, y volver al automático. No se enseñan porcentajes, rachas, comparaciones ni reproches.
- **Guardados:** se pega un enlace. Un **sitio** lleva zona y estación; un **plan** lleva fecha y se archiva cuando pasa. «Me apetece» lo pasa al calendario. Inicio enseña los planes de la semana y los sitios de la estación. No extraigas contenido de Instagram automáticamente.
- **Calendario:**
  - Vista de mes, empezando en lunes. Al tocar un día se ven sus citas, sus recordatorios y lo programado.
  - Citas a mano: título, fecha, hora opcional, tipo (médico, familia, trabajo, otro) y nota.
  - Las de hoy aparecen en Inicio, y las próximas, en la vista Semana. Son lo único planificado con hora de reloj.
  - Google Calendar, en solo lectura, se conecta más adelante. La sincronización en los dos sentidos se hace después y me la consultas antes.
- **Mi dinero** (antes «Patrimonio»):
  - Cuánto hay en total, con saldos apuntados a mano y la fecha del último a la vista. Sin conexión con bancos, sin precios de mercado, sin gastos del día a día y sin consejos de ahorro o inversión.
  - Cada cuenta lleva nombre, tipo, saldo, lo que se ha aportado (opcional) y nota. Una **deuda** resta y va aparte en el reparto. Cerrar una cuenta deja de contarla desde ese día y conserva su historia.
  - Los importes se guardan en céntimos enteros, hasta cien millones de euros. Si uno se puede leer de dos formas («1.500»), pregunta.
  - No se guarda un nombre o una nota con algo parecido a un IBAN o a una tarjeta.
  - «Poner al día» cambia todas las cuentas de una vez, también en una fecha pasada. Se puede deshacer, corregir y borrar. Dos veces el mismo día: queda la última.
  - **Ocultar cifras:** la primera vez están ocultas. Ocultas no están en la página, ni borrosas ni para los lectores de pantalla; los porcentajes y la forma de la línea sí se ven. Se recuerda en cada dispositivo.
  - El recordatorio mensual y la tarjeta de Inicio están apagados de partida. No sale en Estadísticas, en «Tus días», en el tablero ni en los mensajes.
- **Lista de la compra:** falta, se acaba o hay. Lo comprado se queda guardado para volver a pedirlo.
- **Articulación verbal:** ejercicios, grabación y recuento de muletillas. El audio se borra después de transcribirlo.
- **Estadísticas:** cumplimiento por semana, mes y año. Lo hecho a medias cuenta: 3 de 6 vasos es la mitad, no un cero. Las horas, las páginas, las tareas sin tiempo y los hábitos se muestran por separado.

## 8. Datos y seguridad

### En el navegador

- La cuenta es opcional. Sin ella, los datos propios se guardan solo en el navegador, detrás de la interfaz de `js/datos/`. Con ella, las pantallas siguen leyendo y guardando en el dispositivo, y la sincronización va por detrás.
- Las imágenes propias (portadas de libros y las del tablero) se guardan en IndexedDB, reducidas y sin metadatos. Solo JPG, PNG y WebP; nunca SVG. **No salen del dispositivo**, salvo en la copia que descarga el usuario si elige incluirlas.
- Si cambia el formato de los datos, sube su versión y se guarda una copia intacta de la anterior. Se admiten todas las anteriores. La actual es la 7.
- La demo vive en memoria y no escribe nunca donde están los datos propios.
- Sin cuenta, los datos no salen del dispositivo, pero tampoco van cifrados ni tienen copia: se pierden si se borran los datos del navegador, y puede verlos quien use ese mismo navegador. La app lo explica antes de empezar.

### En Supabase

El esquema está en `supabase/migrations/`. Todas las tablas tienen `id`, `user_id` (salvo `perfiles`, cuyo `id` es el del usuario), `created_at` y `updated_at`:

- `perfiles`: los ajustes, los módulos activos y su orden, y lo que la app recuerda de un día para otro. Ahí va también qué tarea se movió, de qué día a cuál y por qué, para poder avisar, deshacer y no repetir.
- Una por lista: `objetivos`, `tareas`, `proyectos`, `deporte`, `suplementos`, `skincare`, `libros`, `renovaciones`, `citas`, `guardados`, `compra`, `cuentas` y `frases` (las propias).
- `tableros`: uno por año y otro por semestre, con su semilla y sus piezas. De las imágenes propias solo se guarda el id.
- `saldos`: una fila por cuenta y día, en céntimos. Al borrar una cuenta se borran los suyos, y un saldo no puede ser de la cuenta de otra persona.
- `dias`: una fila por día con la energía, el agua, las actividades, las tomas y pasos de skincare con su hora, y el resultado.

`dibujos` se añade con su módulo. Enséñame el SQL de cada migración antes de aplicarla.

**Cuenta y sincronización**

- Los datos de cada cuenta van aparte de los de «sin cuenta». No se mezclan nunca. Al cerrar sesión se borran del dispositivo los de la cuenta; si queda algo sin subir, avisa antes.
- El primer inicio de sesión en un dispositivo empieza de cero, baja lo que haya o pregunta qué datos usar. Antes de sustituir nada guarda una copia y deja descargarla.
- Se sincroniza por filas, comparando con cómo estaba la nube la última vez: si cada dispositivo cambia un campo distinto, quedan los dos; si es el mismo, gana el último que sincroniza; lo borrado en uno y editado en otro se conserva.
- Si a la nube le faltan las tablas de un módulo nuevo, lo demás se sincroniza igual, la app avisa de que falta una actualización y no se borra nada por no encontrarlo.
- Las imágenes propias no se suben. En otro dispositivo pone «Esta imagen está en tu otro dispositivo».
- «Borrar mi cuenta» está hecho, pero apagado (`BORRAR_CUENTA_ACTIVO`) hasta ejecutar su migración. Las altas siguen cerradas (`ALTAS_ABIERTAS`).
- La web solo carga archivos propios y solo se conecta a Supabase (CSP en `index.html`).

Requisitos:

- **RLS activado en todas las tablas**, con reglas separadas para leer, crear, modificar y borrar. Cada usuario accede solo a sus filas (`(select auth.uid()) = user_id`), y en crear y modificar usa `with check`. Los archivos subidos siguen la misma regla.
- Prueba RLS con dos usuarios de prueba (`supabase/pruebas/rls.sql`): el usuario B no puede leer, cambiar ni borrar nada del usuario A. Prueba también sin sesión iniciada.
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

Es una sola lista seguida. No empieces un paso sin cerrar el anterior. Los bloques A a F se paran al terminar cada bloque.

**Diseño y maquetación**

1. ✅ Repositorio, estructura, `.gitignore`, logo y README inicial.
2. ✅ Variables CSS, fuentes y componentes básicos: botón, tarjeta, tarea con tick, interruptor y aviso.
3. ✅ Pantalla Hoy, con datos inventados.
4. ✅ Resto de pantallas, con datos inventados.
5. Publicar en GitHub Pages.

**Datos propios y módulos del día a día, guardando en el navegador**

6. ✅ **Bloque A. Datos propios**
   1. Quitar el recuadro de los títulos.
   2. Almacén en el navegador, con pruebas, y separación entre «Ver demo» y «Empezar con mis datos».
   3. Añadir, editar y borrar tareas y objetivos.
   4. Botón «Configurar» y pantallas de deporte, proyectos y libros.
   5. Hoy, Semana y Estadísticas con los datos configurados y solo los módulos activos.
   6. Descargar una copia de los datos en JSON desde Ajustes.
7. ✅ **Bloque B. Agua:** configuración, gotas, planta y cumplimiento parcial en Estadísticas, con pruebas. Incluye restaurar una copia desde Ajustes.
8. ✅ **Bloque C. Suplementos:** módulo separado, configuración, ticks con hora y Estadísticas.
9. ✅ **Bloque D. Skincare:** pasos, días, «Marcar todo» y Estadísticas.
10. ✅ **Bloque E. Calendario:** vista de mes, citas a mano, y citas en Hoy y en Semana.
11. ✅ **Bloque F. Cuadros de Monet:** lista para aprobar, descarga, optimización y créditos. Adelantado a petición de la autora.

**Que el plan funcione**

12. ✅ Reparto de horas de los objetivos, con pruebas.
13. ✅ Recolocación, avisos, deshacer y opciones cuando no se llega, con pruebas.
14. ✅ Energía: aligerar un día bajo y repartir según los patrones, con pruebas.
15. ✅ Deporte, proyectos y libros conectados con el plan.

**Rediseño** (encargo aparte, entre los pasos 15 y 16)

- ✅ Inicio, navegación y aspecto nuevos, portada, Calendario con mes y semana, Renovaciones, Tus días, la montaña, la estantería y Créditos.

**Ajustes tras usarla** (encargo aparte, también antes del paso 16)

- ✅ Marcar todo desde Inicio, tareas sin tiempo o a medias, Mi tablero, Recordatorios, Guardados y lista de la compra, con una prueba que recorre todas las pantallas.

**Detalles de uso** (encargo aparte, también antes del paso 16)

- ✅ Portada en cada apertura, nada repetido en Inicio, vaso y figuras de deporte, skincare por semana, recordatorios en «Cuando puedas», «Tus días» automático y tablero con láminas.
- ✅ Tablero de metas, con 22 dibujos propios; las láminas pasan a ser el fondo de las frases.
- ✅ 28 láminas de los museos de Chicago y Cleveland, dos por tema, además de diez cuadros de las cabeceras.

**Inicio y collage** (encargo aparte, también antes de seguir con el paso 16)

- ✅ Cuadro del mes de fondo con tarjetas de cristal (sin desenfoque en el móvil, para que no dé tirones), cabecera baja, «Hoy» como lista única y barras que crecen al entrar en Estadísticas.
- ✅ Vision board en collage, con 24 dibujos propios y su versión en acuarela.

**Datos y login**

16. ✅ Esquema de Supabase, RLS y pruebas con dos usuarios.
17. ✅ Login, sincronización y paso de los datos del navegador a Supabase, sin duplicar.
18. Borrar cuenta, y descargar también los datos guardados en Supabase. Hecho; falta ejecutar la migración de borrar y encenderlo.
19. ✅ Repaso de la demo: sin registro y sin escribir en Supabase.
20. Web instalable en el móvil. Aquí empiezo a usarla a diario.

**Resto de módulos**

21. ✅ Mi dinero (antes «Patrimonio»).
22. ✅ Guardados. Adelantado en los ajustes.
23. ✅ Lista de la compra. Adelantada en los ajustes.
24. Crear dentro de la app, con un servicio de pago, el dibujo en acuarela de Visión y las imágenes del tablero, como extra opcional.
25. Google Calendar en solo lectura.
26. Agenda de planes del finde, a partir de fuentes públicas que lo permitan.
27. Articulación verbal.

Un módulo cuyo paso no ha llegado aparece en Mis módulos como «Próximamente», sin interruptor.

Los pasos 24 y 27 usan servicios de pago. Antes de elegir uno, compárame dos o tres con su precio actual y su política de datos.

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
