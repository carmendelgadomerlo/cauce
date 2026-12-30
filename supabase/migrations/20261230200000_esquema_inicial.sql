-- Esquema inicial de Cauce.
--
-- Cada fila es de una persona (user_id) y solo ella la ve: lo asegura RLS, al final del archivo.
-- La clave de cada tabla es (user_id, id). El id lo crea la app, así que subir dos veces los mismos
-- datos no los duplica, y dos personas pueden tener el mismo id sin molestarse.
-- Los nombres son los de la app con guion bajo: fechaLimite → fecha_limite.
-- Al borrar la cuenta (auth.users) se borra todo lo suyo.

-- Tipos -------------------------------------------------------------------------------------------

-- El mismo formato que acepta la app en js/datos/copia.js.
create domain public.id_cauce as text check (value ~ '^[A-Za-z0-9_-]{1,64}$');
create domain public.hora_cauce as text check (value ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
create domain public.dias_semana as smallint[] check (value <@ '{1,2,3,4,5,6,7}'::smallint[] and cardinality(value) <= 7);
-- Listas pequeñas que siempre se leen enteras. Con tope, para que nadie llene la base de datos.
create domain public.lista_json as jsonb check (jsonb_typeof(value) = 'array' and octet_length(value::text) <= 100000);

-- Ajustes -----------------------------------------------------------------------------------------

create table public.perfiles (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  version_datos smallint not null default 4 check (version_datos > 0),
  nombre text not null default '' check (char_length(nombre) <= 40),
  maximo_diario smallint not null default 240 check (maximo_diario between 30 and 1440),
  modulos text[] not null default '{plan}' check (cardinality(modulos) <= 40),
  orden text[] not null default '{}' check (cardinality(orden) <= 40),
  frases text not null default 'todas' check (frases in ('todas', 'cauce', 'mias', 'ninguna')),
  cuando_no_da_tiempo text not null default 'partir' check (cuando_no_da_tiempo in ('partir', 'completa')),
  novedades text[] check (cardinality(novedades) <= 40),
  figura text check (figura in ('mujer', 'hombre', 'ninguna')),
  agua_objetivo smallint check (agua_objetivo between 1 and 20),
  resultados_desde date,
  -- Lo que la app recuerda de un día para otro: frase, montana, aligerado y recolocacion.
  estado jsonb not null default '{}' check (jsonb_typeof(estado) = 'object' and octet_length(estado::text) <= 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Listas. `posicion` es el orden que ha puesto la persona. ----------------------------------------

create table public.objetivos (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id public.id_cauce not null,
  posicion integer not null default 0,
  titulo text not null check (char_length(titulo) between 1 and 120),
  periodo text not null check (periodo in ('mensual', 'semestral', 'anual')),
  fecha_limite date not null,
  minutos integer not null default 0 check (minutos between 0 and 300000),
  minutos_semana integer not null default 0 check (minutos_semana between 0 and 6000),
  prioridad text not null default 'media' check (prioridad in ('alta', 'media', 'baja')),
  exigente boolean not null default false,
  semanal_desde date,
  conseguido boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  check (minutos = 0 or minutos_semana = 0)
);

create table public.tareas (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id public.id_cauce not null,
  posicion integer not null default 0,
  titulo text not null check (char_length(titulo) between 1 and 120),
  minutos smallint not null default 0 check (minutos between 0 and 1440),
  fecha date not null,
  objetivo_id public.id_cauce,
  modo text not null default '' check (modo in ('', 'partir', 'completa')),
  exigente boolean not null default false,
  hecha boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  -- Con user_id dentro, una tarea no puede apuntar al objetivo de otra persona.
  foreign key (user_id, objetivo_id) references public.objetivos (user_id, id) on delete set null (objetivo_id)
);

create table public.proyectos (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id public.id_cauce not null,
  posicion integer not null default 0,
  nombre text not null check (char_length(nombre) between 1 and 120),
  estado text not null check (estado in ('idea', 'en-marcha', 'en-pausa', 'terminado')),
  siguiente text not null default '' check (char_length(siguiente) <= 120),
  minutos integer not null default 0 check (minutos between 0 and 300000),
  objetivo_id public.id_cauce,
  pasos public.lista_json not null default '[]', -- los ya hechos: [{ texto, fecha }]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, objetivo_id) references public.objetivos (user_id, id) on delete set null (objetivo_id)
);

create table public.deporte (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id public.id_cauce not null,
  posicion integer not null default 0,
  tipo text not null check (tipo in ('funcional', 'fuerza', 'correr', 'yoga', 'otros')),
  nota text not null default '' check (char_length(nota) <= 80),
  dias public.dias_semana not null check (cardinality(dias) > 0),
  minutos smallint not null check (minutos between 1 and 1440),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.suplementos (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id public.id_cauce not null,
  posicion integer not null default 0,
  nombre text not null check (char_length(nombre) between 1 and 80),
  dias public.dias_semana not null check (cardinality(dias) > 0),
  tomas public.lista_json not null check (jsonb_array_length(tomas) between 1 and 8), -- [{ id, momento, hora }]
  nota text not null default '' check (char_length(nota) <= 200),
  reponer boolean not null default false,
  quedan smallint not null default 0 check (quedan between 0 and 5000),
  antelacion text not null default '7' check (antelacion in ('3', '7', '15', '30')),
  avisado boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.skincare (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id public.id_cauce not null,
  posicion integer not null default 0,
  nombre text not null check (char_length(nombre) between 1 and 80),
  producto text not null default '' check (char_length(producto) <= 120),
  aparato text not null default '' check (char_length(aparato) <= 120),
  modo text not null default '' check (char_length(modo) <= 80),
  momento text not null check (momento in ('manana', 'noche', 'ambas')),
  frecuencia text not null default 'diaria' check (frecuencia in ('diaria', 'dias', 'semana')),
  dias public.dias_semana not null default '{1,2,3,4,5,6,7}',
  veces smallint not null default 0 check (veces between 0 and 6),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  check (frecuencia <> 'dias' or cardinality(dias) > 0),
  check (frecuencia <> 'semana' or veces > 0)
);

create table public.libros (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id public.id_cauce not null,
  posicion integer not null default 0,
  titulo text not null check (char_length(titulo) between 1 and 120),
  autor text not null default '' check (char_length(autor) <= 120),
  estado text not null check (estado in ('pendiente', 'leyendo', 'leido')),
  paginas_totales smallint not null default 0 check (paginas_totales between 0 and 20000),
  pagina_actual smallint not null default 0 check (pagina_actual between 0 and 20000),
  paginas smallint not null default 0 check (paginas between 0 and 2000),
  minutos smallint check (minutos between 0 and 1440), -- de antes de contar por páginas
  foto public.id_cauce, -- solo el id: la imagen no sale del dispositivo
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  check (paginas_totales = 0 or pagina_actual <= paginas_totales)
);

-- En pantalla, «Recordatorios».
create table public.renovaciones (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id public.id_cauce not null,
  posicion integer not null default 0,
  nombre text not null check (char_length(nombre) between 1 and 120),
  categoria text not null check (categoria in ('comprar', 'cita', 'documentos', 'coche', 'seguros', 'ninos', 'facturas', 'suscripciones', 'salud', 'otros')),
  fecha date,
  fin date,
  dia smallint check (dia between 1 and 31), -- el día del mes previsto, para no perder el 31 en febrero
  dia_fin smallint check (dia_fin between 1 and 31),
  repeticion text not null default 'no' check (repeticion in ('no', '1', '3', '6', '12', 'anios')),
  anios smallint not null default 0 check (anios between 0 and 50),
  antelacion text not null default '7' check (antelacion in ('0', '3', '7', '15', '30', '60', '90')),
  importe integer not null default 0 check (importe between 0 and 100000000), -- en céntimos
  nota text not null default '' check (char_length(nota) <= 200),
  hecha boolean not null default false,
  historial public.lista_json not null default '[]', -- [{ hecha, fecha, fin, dia, diaFin }]
  pospuesto date,
  suplemento_id public.id_cauce, -- sin enlace: el recordatorio sigue aunque se borre el suplemento
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  check (fin is null or (fecha is not null and fin >= fecha)),
  check (repeticion <> 'anios' or anios > 0)
);

create table public.citas (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id public.id_cauce not null,
  posicion integer not null default 0,
  titulo text not null check (char_length(titulo) between 1 and 120),
  fecha date not null,
  hora public.hora_cauce,
  tipo text not null default 'otro' check (tipo in ('medico', 'familia', 'trabajo', 'otro')),
  nota text not null default '' check (char_length(nota) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.guardados (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id public.id_cauce not null,
  posicion integer not null default 0,
  enlace text not null default '' check (enlace = '' or (enlace ~* '^https?://' and char_length(enlace) <= 2000)),
  titulo text not null check (char_length(titulo) between 1 and 120),
  tipo text not null check (tipo in ('sitio', 'plan')),
  zona text not null default '' check (char_length(zona) <= 120),
  estaciones text[] not null default '{}' check (estaciones <@ '{primavera,verano,otono,invierno}'::text[] and cardinality(estaciones) <= 4),
  fecha date,
  lugar text not null default '' check (char_length(lugar) <= 120),
  visitado boolean not null default false,
  cita_id public.id_cauce,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  check (tipo <> 'plan' or fecha is not null),
  foreign key (user_id, cita_id) references public.citas (user_id, id) on delete set null (cita_id)
);

create table public.compra (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id public.id_cauce not null,
  posicion integer not null default 0,
  nombre text not null check (char_length(nombre) between 1 and 80),
  estado text not null default 'falta' check (estado in ('hay', 'acaba', 'falta')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Las propias. Las de Cauce están en js/modulos/frases.js.
create table public.frases (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id public.id_cauce not null,
  posicion integer not null default 0,
  texto text not null check (char_length(texto) between 1 and 200),
  autor text not null default '' check (char_length(autor) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Lo que va por periodo o por día -----------------------------------------------------------------

-- El id es el periodo: "2026" o "2026-2".
create table public.tableros (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (id ~ '^[0-9]{4}(-[12])?$'),
  plantilla text not null default 'mosaico' check (plantilla in ('mosaico', 'destacada', 'cuadricula')),
  piezas public.lista_json not null default '[]' check (jsonb_array_length(piezas) <= 12), -- [{ id, tipo, texto, foto, objetivoId }]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Una fila por persona y día, con todo lo apuntado ese día. Marcar algo cambia solo esa fila.
create table public.dias (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id date not null,
  energia smallint check (energia between 1 and 5),
  animo text check (animo in ('genial', 'bien', 'regular')), -- el color elegido a mano en «Tus días»
  ampliado smallint check (ampliado between 0 and 1440), -- minutos máximos de ese día, si se han subido
  vasos boolean[] check (cardinality(vasos) between 1 and 20),
  actividades public.lista_json,
  rutinas public.lista_json, -- suplementos y skincare, con la hora de cada tick
  resultado public.lista_json, -- lo hecho y lo previsto, al terminar el día
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Para que borrar un objetivo o una cita no recorra tablas enteras.
create index on public.tareas (user_id, objetivo_id);
create index on public.proyectos (user_id, objetivo_id);
create index on public.guardados (user_id, cita_id);

-- Permisos ----------------------------------------------------------------------------------------

create function public.poner_fecha_de_cambio() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end
$$;
revoke execute on function public.poner_fecha_de_cambio() from public, anon, authenticated;

-- Lo mismo para todas las tablas: así ninguna se queda sin una regla por un despiste.
do $$
declare
  tabla text;
  es_suya text;
begin
  foreach tabla in array array[
    'perfiles', 'objetivos', 'tareas', 'proyectos', 'deporte', 'suplementos', 'skincare', 'libros',
    'renovaciones', 'citas', 'guardados', 'compra', 'frases', 'tableros', 'dias'
  ] loop
    es_suya := format('(select auth.uid()) = %I', case tabla when 'perfiles' then 'id' else 'user_id' end);

    -- Sin sesión (anon) no se puede nada. Con sesión, solo lo justo: por ejemplo, vaciar una tabla
    -- entera (truncate) se salta RLS, así que no se da.
    execute format('revoke all on public.%I from public, anon, authenticated', tabla);
    execute format('grant select, insert, update, delete on public.%I to authenticated', tabla);

    execute format('alter table public.%I enable row level security', tabla);
    execute format('create policy "Leer lo propio" on public.%I for select to authenticated using (%s)', tabla, es_suya);
    execute format('create policy "Crear lo propio" on public.%I for insert to authenticated with check (%s)', tabla, es_suya);
    execute format('create policy "Cambiar lo propio" on public.%I for update to authenticated using (%s) with check (%s)', tabla, es_suya, es_suya);
    execute format('create policy "Borrar lo propio" on public.%I for delete to authenticated using (%s)', tabla, es_suya);

    execute format('create trigger fecha_de_cambio before update on public.%I for each row execute function public.poner_fecha_de_cambio()', tabla);
  end loop;
end
$$;
