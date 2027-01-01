-- El tablero pasa a ser de metas: desaparece la composición «mosaico» y sus tableros van a la cuadrícula.
-- Es el formato 5 de los datos de la app.
alter table public.tableros drop constraint tableros_plantilla_check;
update public.tableros set plantilla = 'cuadricula' where plantilla = 'mosaico';
alter table public.tableros
  alter column plantilla set default 'cuadricula',
  add constraint tableros_plantilla_check check (plantilla in ('cuadricula', 'destacada'));

alter table public.perfiles alter column version_datos set default 5;
