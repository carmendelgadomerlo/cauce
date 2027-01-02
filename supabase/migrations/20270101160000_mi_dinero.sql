-- «Mi dinero»: las cuentas y su saldo de cada día, apuntados a mano. Es el formato 7 de los datos de la app.
-- Todo en céntimos enteros, hasta 100 millones de euros: por eso son bigint. Lo que ya había no cambia.
create table public.cuentas (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id public.id_cauce not null,
  posicion integer not null default 0,
  nombre text not null check (char_length(nombre) between 1 and 80),
  tipo text not null check (tipo in ('cuentas', 'inversion', 'cripto', 'inmobiliario', 'efectivo', 'otro', 'deuda')),
  aportado bigint check (aportado between -10000000000 and 10000000000), -- sin los movimientos; null si no se lleva
  nota text not null default '' check (char_length(nota) <= 200),
  cerrada date, -- desde qué día no cuenta
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Una fila por cuenta y día.
create table public.saldos (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (id = to_char(dia, 'YYYY-MM-DD') || '_' || cuenta_id), -- el que usa la app
  cuenta_id public.id_cauce not null,
  dia date not null,
  saldo bigint not null check (saldo between 0 and 10000000000),
  movimiento bigint not null default 0 check (movimiento between -10000000000 and 10000000000), -- lo metido o sacado
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, cuenta_id, dia),
  unique (user_id, id),
  -- Con user_id dentro, un saldo no puede apuntar a la cuenta de otra persona. Al borrar la cuenta, se van con ella.
  foreign key (user_id, cuenta_id) references public.cuentas (user_id, id) on delete cascade
);

-- Los mismos permisos y reglas que las demás tablas.
do $$
declare
  tabla text;
begin
  foreach tabla in array array['cuentas', 'saldos'] loop
    execute format('revoke all on public.%I from public, anon, authenticated', tabla);
    execute format('grant select, insert, update, delete on public.%I to authenticated', tabla);

    execute format('alter table public.%I enable row level security', tabla);
    execute format('create policy "Leer lo propio" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', tabla);
    execute format('create policy "Crear lo propio" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', tabla);
    execute format('create policy "Cambiar lo propio" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', tabla);
    execute format('create policy "Borrar lo propio" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', tabla);

    execute format('create trigger fecha_de_cambio before update on public.%I for each row execute function public.poner_fecha_de_cambio()', tabla);
  end loop;
end
$$;

alter table public.perfiles alter column version_datos set default 7;
