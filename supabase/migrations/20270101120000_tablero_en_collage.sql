-- El tablero pasa a ser un collage: la composición ya no se elige por nombre, sale de una semilla.
-- Cada pieza lleva ahora una etiqueta corta: [{ id, tipo, texto, etiqueta, foto, objetivoId }]. Sus textos,
-- imágenes y objetivos no cambian. Las citas se pueden marcar como hechas. Es el formato 6 de los datos de la app.
alter table public.tableros
  drop column plantilla,
  add column semilla integer not null default 0 check (semilla between 0 and 999999);

-- A las piezas que ya hubiera se les pone su texto de etiqueta, recortado. Una frase no lleva.
update public.tableros set piezas = (
  select coalesce(jsonb_agg(
    jsonb_build_object('etiqueta', case when pieza ->> 'tipo' = 'foto' then left(pieza ->> 'texto', 24) else '' end) || pieza
    order by orden
  ), '[]'::jsonb)
  from jsonb_array_elements(piezas) with ordinality as una (pieza, orden)
);

alter table public.citas add column hecha boolean not null default false;

alter table public.perfiles alter column version_datos set default 6;
