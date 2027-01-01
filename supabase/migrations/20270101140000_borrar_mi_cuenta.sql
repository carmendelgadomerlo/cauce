-- «Borrar mi cuenta»: borra a la persona que ha iniciado sesión y, en cascada, todas sus filas.
-- No recibe ningún dato: el usuario sale de la sesión, así que nadie puede borrar a otra persona.
-- Va con permisos de quien la crea (security definer) porque la app no puede tocar auth.users, y con
-- search_path vacío para que no se pueda colar otra tabla u otra función con el mismo nombre.
create function public.borrar_mi_cuenta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo constant uuid := auth.uid();
begin
  if yo is null then
    raise exception 'Hace falta iniciar sesión' using errcode = 'insufficient_privilege';
  end if;
  delete from auth.users where id = yo;
end
$$;

-- Supabase da permiso a todos al crear una función. Se quita y se deja solo a quien tiene sesión.
revoke all on function public.borrar_mi_cuenta() from public, anon, authenticated;
grant execute on function public.borrar_mi_cuenta() to authenticated;
