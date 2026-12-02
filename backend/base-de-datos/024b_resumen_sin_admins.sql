-- 024b · El resumen del panel no cuenta a las administradoras como usuarias.
create or replace function public.admin_resumen()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'solo_admin' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'usuarios',          (select count(*) from auth.users u
                          where not exists (select 1 from public.administradores a where a.usuario_id = u.id)),
    'nuevos_7_dias',     (select count(*) from auth.users u
                          where u.created_at > now() - interval '7 days'
                            and not exists (select 1 from public.administradores a where a.usuario_id = u.id)),
    'plan_completo',     (select count(*) from public.perfiles p
                          where p.plan = 'completo'
                            and not exists (select 1 from public.administradores a where a.usuario_id = p.id)),
    'reportes',          (select count(*) from public.reportes where tipo <> 'opinion' and estado = 'pendiente'),
    'opiniones',         (select count(*) from public.reportes where tipo = 'opinion' and estado = 'pendiente'),
    'arrepentimientos',  (select count(*) from public.arrepentimientos where estado = 'pendiente')
  );
end;
$$;
revoke execute on function public.admin_resumen() from public, anon;
grant execute on function public.admin_resumen() to authenticated;