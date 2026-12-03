-- 026 · La lista de usuarios del panel no muestra las cuentas de administración.
-- Se puede correr más de una vez.

create or replace function public.admin_usuarios(p_busqueda text default null)
returns table (id uuid, email text, nombre text, plan text, plan_estudio text, creado_en timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  texto text := nullif(trim(coalesce(p_busqueda, '')), '');
begin
  if not public.es_admin() then
    raise exception 'solo_admin' using errcode = '42501';
  end if;
  return query
    select u.id, u.email::text, p.nombre, p.plan, p.plan_id, u.created_at
    from auth.users u
    left join public.perfiles p on p.id = u.id
    where not exists (select 1 from public.administradores a where a.usuario_id = u.id)
      and (texto is null
           or u.email ilike '%' || texto || '%'
           or p.nombre ilike '%' || texto || '%')
    order by u.created_at desc
    limit 50;
end;
$$;
revoke execute on function public.admin_usuarios(text) from public, anon;
grant execute on function public.admin_usuarios(text) to authenticated;