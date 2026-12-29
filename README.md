<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo/cauce-logo-claro.svg">
    <img src="assets/logo/cauce-logo.svg" alt="Cauce" width="320">
  </picture>
</p>

<p align="center"><em>Si el día se tuerce, tu plan vuelve a su cauce.</em></p>

> **Estado:** en construcción. Ya están la base visual y los componentes básicos; todavía no hay pantallas ni funciones. El enlace a la demo irá aquí cuando se publique.

## Qué es

Cauce será una app web de organización personal que reúne en un solo sitio lo que suele estar repartido en muchas: tareas, objetivos, hábitos, proyectos o libros. Cada persona activará solo los módulos que quiera.

## Qué problema resuelve

Los horarios cerrados se rompen en cuanto el día se complica. Cauce organizará la vida **por horas totales, no por horarios**: si un día no sale como estaba previsto, repartirá lo pendiente entre los días que quedan. Si ya no se llega a tiempo, preguntará qué hacer y ofrecerá opciones con números.

## Tecnologías previstas

- HTML, CSS y JavaScript con módulos ES, sin framework ni compilación.
- Supabase para el login, la base de datos y las funciones de servidor.
- GitHub Pages para publicarla.
- `node --test` para probar la lógica del plan.

## Cómo verla en local

De momento se puede abrir una página de muestra con los componentes. Hacen falta VS Code y la extensión Live Server:

```powershell
git clone https://github.com/carmendelgadomerlo/cauce.git
cd cauce
code .
```

Después, clic derecho en `componentes.html` > «Open with Live Server».

## Plan de trabajo

El diseño, las reglas y el orden de los pasos están en [PLAN.md](PLAN.md).
