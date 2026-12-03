-- 025 · Borrar mi cuenta: el alumno borra su cuenta y todo lo suyo, cuando quiera, desde Perfil.
-- La app primero borra sus archivos del almacenamiento; después llama a esta función, que borra la cuenta.
-- Al borrar la cuenta se borra en cadena todo lo que cargó (perfil, materias, notas, tareas, fechas, etc.).
-- Los reportes y opiniones quedan, pero sin su usuario (no se pueden relacionar con él).
-- Se puede correr más de una vez.

create or replace function public.borrar_mi_cuenta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'sin_sesion' using errcode = '42501';
  end if;
  -- Las cuentas de administración no se borran desde acá.
  if exists (select 1 from public.administradores where usuario_id = uid) then
    raise exception 'cuenta_admin' using errcode = '42501';
  end if;
  -- Si todavía quedan archivos suyos en el almacenamiento, no seguimos (se borran antes, desde la app).
  if exists (
    select 1 from storage.objects
    where bucket_id = 'archivos' and (storage.foldername(name))[1] = uid::text
  ) then
    raise exception 'quedan_archivos' using errcode = 'P0001';
  end if;

  delete from auth.users where id = uid;
end;
$$;
revoke execute on function public.borrar_mi_cuenta() from public, anon;
grant execute on function public.borrar_mi_cuenta() to authenticated;
