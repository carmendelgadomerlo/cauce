<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo/cauce-logo-claro.svg">
    <img src="assets/logo/cauce-logo.svg" alt="Cauce" width="320">
  </picture>
</p>

<p align="center"><em>Si el día se tuerce, tu plan vuelve a su cauce.</em></p>

<p align="center"><strong><a href="https://carmendelgadomerlo.github.io/cauce/">Ver la demo</a></strong> · con datos inventados</p>

> **Estado:** en construcción. Ya se puede usar con datos propios, que se guardan solo en el navegador, o ver la demo con datos inventados. Reparte las horas de los objetivos entre los días que quedan, recoloca las tareas sin hacer y reúne en Inicio lo de cada día. Todavía no se puede crear una cuenta.

## Qué es

Cauce será una app web de organización personal que reúne en un solo sitio lo que suele estar repartido en muchas: tareas, objetivos, hábitos, proyectos o libros. Cada persona activará solo los módulos que quiera.

Ya incluye:

- **Inicio** con lo de hoy en una sola lista y acciones rápidas que se pueden deshacer.
- **Calendario** de mes y semana, con descarga `.ics` para el móvil.
- **Recordatorios** de lo que caduca, se repite o no quieres tener en la cabeza.
- **Visión**: escribes tus deseos y sale un vision board en collage, que puedes descargar como imagen, y una montaña que se sube con las horas hechas.
- **Guardados**, para los enlaces de sitios y planes, y **lista de la compra**.
- **Tus días**, que se colorea solo con lo que haces, **Libros** en su estantería, agua, suplementos, skincare, deporte, proyectos y energía.

## Qué problema resuelve

Los horarios cerrados se rompen en cuanto el día se complica. Cauce organizará la vida **por horas totales, no por horarios**: si un día no sale como estaba previsto, repartirá lo pendiente entre los días que quedan. Si ya no se llega a tiempo, preguntará qué hacer y ofrecerá opciones con números.

## Tecnologías previstas

- HTML, CSS y JavaScript con módulos ES, sin framework ni compilación.
- Supabase para el login, la base de datos y las funciones de servidor.
- GitHub Pages para publicarla.
- `node --test` para probar la lógica del plan.

## Cómo verla en local

Hacen falta VS Code y la extensión Live Server:

```powershell
git clone https://github.com/carmendelgadomerlo/cauce.git
cd cauce
code .
```

Después, clic derecho en `index.html` > «Open with Live Server». No funciona con doble clic, porque el navegador bloquea los módulos de JavaScript fuera de un servidor.

Los estados de cada pantalla se pueden ver poniendo `?estado=vacia`, `?estado=cargando` o `?estado=error` delante de la almohadilla. Por ejemplo: `index.html?estado=vacia#/inicio`. Los componentes sueltos están en `componentes.html`.

## Pruebas

Con Node.js instalado, sin dependencias:

```powershell
node --test
```

Además de la lógica, recorren todas las pantallas, vacías y con datos, y pulsan todos sus botones.

## Dónde se guardan los datos

En el almacenamiento del navegador, sin cifrar; las imágenes propias, en IndexedDB. No salen del dispositivo, pero se pierden si se borran los datos del navegador. En Ajustes se puede descargar una copia, con o sin imágenes, y restaurarla. La demo vive en memoria y no los toca nunca.

## Imágenes y tipografías

Cuadros de Claude Monet del Art Institute of Chicago, con licencia CC0. Títulos y enlaces en [CREDITOS.md](assets/cuadros/CREDITOS.md). Los dibujos de metas y de deporte son propios de Cauce. Las láminas del tablero son de ese museo y del Cleveland Museum of Art, también CC0: [CREDITOS.md](assets/laminas/CREDITOS.md).

Las tipografías Italiana y Nunito Sans usan la SIL Open Font License. Su texto está junto a cada una, en `assets/fuentes/`. La app lo reúne todo en Más > Créditos.

## Plan de trabajo

El diseño, las reglas y el orden de los pasos están en [PLAN.md](PLAN.md).
