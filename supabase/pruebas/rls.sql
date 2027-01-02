-- Prueba de permisos con dos usuarios inventados, Ana y Berto, y sin sesión.
-- Se pega entera en el SQL Editor de Supabase. Si algo falla, se para y dice qué. Al final se deshace
-- todo (rollback): no deja usuarios ni filas.
begin;

do $$
declare
  ana constant uuid := '00000000-0000-4000-8000-00000000000a';
  berto constant uuid := '00000000-0000-4000-8000-00000000000b';
  tabla text;
  dueno text;
  cuantas bigint;
  tablas text[];
begin
  -- 1. Todas las tablas, también las que se añadan después, tienen RLS y sus cuatro reglas.
  select array_agg(c.relname::text order by c.relname) into tablas
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p');
  foreach tabla in array tablas loop
    if not (select relrowsecurity from pg_class where oid = format('public.%I', tabla)::regclass) then
      raise exception 'FALLO: % no tiene RLS', tabla;
    end if;
    select count(distinct cmd) into cuantas from pg_policies
    where schemaname = 'public' and tablename = tabla and cmd in ('SELECT', 'INSERT', 'UPDATE', 'DELETE');
    if cuantas <> 4 then raise exception 'FALLO: % tiene % reglas de 4', tabla, cuantas; end if;
    select count(*) into cuantas from pg_policies
    where schemaname = 'public' and tablename = tabla
      and (coalesce(qual, 'auth.uid()') not like '%auth.uid()%' or coalesce(with_check, 'auth.uid()') not like '%auth.uid()%');
    if cuantas <> 0 then raise exception 'FALLO: % tiene reglas que no miran de quién es la fila', tabla; end if;
    if has_table_privilege('authenticated', format('public.%I', tabla), 'truncate') then
      raise exception 'FALLO: con sesión se puede vaciar %', tabla;
    end if;
  end loop;

  insert into auth.users (id, email) values (ana, 'ana@example.com'), (berto, 'berto@example.com');

  -- 2. Ana entra y crea una fila en cada tabla. user_id se pone solo.
  perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  insert into public.perfiles (nombre) values ('Ana');
  insert into public.objetivos (id, titulo, periodo, fecha_limite) values ('uno', 'Objetivo', 'anual', '2027-12-31');
  insert into public.tareas (id, titulo, fecha, objetivo_id) values ('uno', 'Tarea', '2027-01-01', 'uno');
  insert into public.proyectos (id, nombre, estado, objetivo_id) values ('uno', 'Proyecto', 'idea', 'uno');
  insert into public.deporte (id, tipo, dias, minutos) values ('uno', 'yoga', '{1,3}', 30);
  insert into public.suplementos (id, nombre, dias, tomas) values ('uno', 'Cápsula', '{1}', '[{"id":"1","momento":"manana","hora":null}]');
  insert into public.skincare (id, nombre, momento) values ('uno', 'Paso', 'noche');
  insert into public.libros (id, titulo, estado) values ('uno', 'Libro', 'leyendo');
  insert into public.renovaciones (id, nombre, categoria) values ('uno', 'Recordatorio', 'otros');
  insert into public.citas (id, titulo, fecha, hora) values ('uno', 'Cita', '2027-01-01', '10:30');
  insert into public.guardados (id, titulo, tipo, enlace, cita_id) values ('uno', 'Sitio', 'sitio', 'https://example.com/', 'uno');
  insert into public.compra (id, nombre) values ('uno', 'Pan');
  insert into public.frases (id, texto) values ('uno', 'Frase');
  insert into public.tableros (id) values ('2027');
  insert into public.dias (id, energia, vasos) values ('2027-01-01', 3, '{true,false}');
  insert into public.cuentas (id, nombre, tipo) values ('uno', 'Cuenta', 'cuentas');
  insert into public.saldos (id, cuenta_id, dia, saldo) values ('2027-01-01_uno', 'uno', '2027-01-01', 1000);

  -- Así, si se añade una tabla y se olvida aquí, la prueba lo dice.
  foreach tabla in array tablas loop
    execute format('select count(*) from public.%I', tabla) into cuantas;
    if cuantas <> 1 then raise exception 'FALLO: Ana tendría que ver 1 fila en %, y ve %', tabla, cuantas; end if;
  end loop;

  -- 3. Berto no puede leer, cambiar, borrar ni crear nada de Ana.
  perform set_config('request.jwt.claims', json_build_object('sub', berto, 'role', 'authenticated')::text, true);
  foreach tabla in array tablas loop
    execute format('select count(*) from public.%I', tabla) into cuantas;
    if cuantas <> 0 then raise exception 'FALLO: Berto lee % de Ana', tabla; end if;
    execute format('update public.%I set updated_at = now()', tabla);
    get diagnostics cuantas = row_count;
    if cuantas <> 0 then raise exception 'FALLO: Berto cambia % de Ana', tabla; end if;
    execute format('delete from public.%I', tabla);
    get diagnostics cuantas = row_count;
    if cuantas <> 0 then raise exception 'FALLO: Berto borra % de Ana', tabla; end if;
  end loop;

  begin
    insert into public.compra (user_id, id, nombre) values (ana, 'dos', 'Leche');
    raise exception 'FALLO: Berto crea filas a nombre de Ana';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.perfiles (id, nombre) values (ana, 'Otra');
    raise exception 'FALLO: Berto crea el perfil de Ana';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.tareas (id, titulo, fecha, objetivo_id) values ('dos', 'Tarea', '2027-01-01', 'uno');
    raise exception 'FALLO: Berto enlaza una tarea con el objetivo de Ana';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.saldos (id, cuenta_id, dia, saldo) values ('2027-01-02_uno', 'uno', '2027-01-02', 1);
    raise exception 'FALLO: Berto apunta un saldo en la cuenta de Ana';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.saldos (user_id, id, cuenta_id, dia, saldo) values (ana, '2027-01-02_uno', 'uno', '2027-01-02', 1);
    raise exception 'FALLO: Berto apunta un saldo a nombre de Ana';
  exception when insufficient_privilege then null;
  end;

  -- Tener el mismo id que Ana no es un problema. Regalarle una fila, sí.
  insert into public.compra (id, nombre) values ('uno', 'Pan de Berto');
  begin
    update public.compra set user_id = ana, id = 'tres' where id = 'uno';
    raise exception 'FALLO: Berto pasa una fila suya a Ana';
  exception when insufficient_privilege then null;
  end;

  -- 4. Sin sesión no se puede ni leer.
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
  foreach tabla in array tablas loop
    begin
      execute format('select count(*) from public.%I', tabla) into cuantas;
      raise exception 'FALLO: sin sesión se puede leer %', tabla;
    exception when insufficient_privilege then null;
    end;
    begin
      execute format('delete from public.%I', tabla);
      raise exception 'FALLO: sin sesión se puede borrar en %', tabla;
    exception when insufficient_privilege then null;
    end;
  end loop;

  -- 5. Ana sigue teniendo lo suyo, y borrar un objetivo no borra su tarea.
  perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  foreach tabla in array tablas loop
    execute format('select count(*) from public.%I', tabla) into cuantas;
    if cuantas <> 1 then raise exception 'FALLO: a Ana le falta su fila de %', tabla; end if;
  end loop;
  delete from public.objetivos where id = 'uno';
  if (select count(*) from public.tareas where objetivo_id is null) <> 1 then
    raise exception 'FALLO: al borrar el objetivo, la tarea tenía que quedarse sin él';
  end if;
  begin
    insert into public.saldos (id, cuenta_id, dia, saldo) values ('otro', 'uno', '2027-01-01', 5);
    raise exception 'FALLO: una cuenta tiene dos saldos el mismo día';
  exception when unique_violation or check_violation then null;
  end;
  delete from public.cuentas where id = 'uno';
  if exists (select 1 from public.saldos) then
    raise exception 'FALLO: al borrar una cuenta tenían que borrarse sus saldos';
  end if;
  -- Otra vez, para comprobar más abajo que se van con la persona.
  insert into public.cuentas (id, nombre, tipo) values ('uno', 'Cuenta', 'cuentas');
  insert into public.saldos (id, cuenta_id, dia, saldo) values ('2027-01-01_uno', 'uno', '2027-01-01', 1000);

  -- 6. Nadie puede borrar a otra persona: la función no recibe a quién, y sin sesión no se puede llamar.
  select count(*) into cuantas from pg_proc where pronamespace = 'public'::regnamespace and proname = 'borrar_mi_cuenta';
  if cuantas <> 1 then raise exception 'FALLO: tendría que haber una función borrar_mi_cuenta, y hay %. ¿Falta su migración?', cuantas; end if;
  if not exists (
    select 1 from pg_proc where oid = to_regprocedure('public.borrar_mi_cuenta()') and prosecdef and proconfig = array['search_path=""']
  ) then
    raise exception 'FALLO: borrar_mi_cuenta tiene que ir sin datos, con security definer y con search_path vacío';
  end if;
  if has_function_privilege('anon', 'public.borrar_mi_cuenta()', 'execute')
    or not has_function_privilege('authenticated', 'public.borrar_mi_cuenta()', 'execute') then
    raise exception 'FALLO: solo quien tiene sesión puede llamar a borrar_mi_cuenta';
  end if;
  begin
    delete from auth.users where id = berto;
    get diagnostics cuantas = row_count;
    if cuantas <> 0 then raise exception 'FALLO: Ana borra a Berto sin pasar por la función'; end if;
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, true);
  begin
    perform public.borrar_mi_cuenta();
    raise exception 'FALLO: se puede borrar una cuenta sin decir quién es';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
  begin
    perform public.borrar_mi_cuenta();
    raise exception 'FALLO: sin sesión se puede llamar a borrar_mi_cuenta';
  exception when insufficient_privilege then null;
  end;
  perform set_config('role', 'none', true);
  if (select count(*) from auth.users where id in (ana, berto)) <> 2 then
    raise exception 'FALLO: se ha borrado a alguien que no lo ha pedido';
  end if;

  -- 7. Cuando Ana borra su cuenta no queda nada suyo, y Berto y lo suyo siguen.
  perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  perform public.borrar_mi_cuenta();
  perform set_config('role', 'none', true);
  if exists (select 1 from auth.users where id = ana) then raise exception 'FALLO: Ana sigue teniendo cuenta'; end if;
  if not exists (select 1 from auth.users where id = berto) then raise exception 'FALLO: se ha borrado a Berto'; end if;
  foreach tabla in array tablas loop
    dueno := case tabla when 'perfiles' then 'id' else 'user_id' end;
    execute format('select count(*) from public.%I where %I = $1', tabla, dueno) into cuantas using ana;
    if cuantas <> 0 then raise exception 'FALLO: quedan datos de Ana en %', tabla; end if;
  end loop;
  if (select count(*) from public.compra where user_id = berto) <> 1 then
    raise exception 'FALLO: se ha borrado algo de Berto';
  end if;
end
$$;

rollback;
