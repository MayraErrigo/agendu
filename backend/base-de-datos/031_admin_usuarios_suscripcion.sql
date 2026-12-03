-- 031 · Panel → Usuarios: además del alta, la suscripción de cada uno
-- (desde cuándo paga, hasta cuándo está pago, si la dio de baja) y un filtro para ver solo los del plan completo.
-- Se puede correr más de una vez.

drop function if exists public.admin_usuarios(text);
drop function if exists public.admin_usuarios(text, boolean);

create function public.admin_usuarios(p_busqueda text default null, p_solo_completo boolean default false)
returns table (
  id                  uuid,
  email               text,
  nombre              text,
  plan                text,
  plan_estudio        text,
  creado_en           timestamptz,
  suscripcion_estado  text,         -- authorized, paused, cancelled (o null si nunca se suscribió)
  suscripcion_desde   timestamptz,  -- primer pago (o cuando se suscribió, si todavía no hay pagos)
  pago_hasta          timestamptz
)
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
    select u.id, u.email::text, p.nombre, p.plan, p.plan_id, u.created_at,
           s.estado, coalesce(pg.primer_pago, s.creado_en), s.pago_hasta
    from auth.users u
    left join public.perfiles p on p.id = u.id
    left join lateral (
      select x.mp_id, x.estado, x.creado_en, x.pago_hasta
      from public.suscripciones x
      where x.usuario_id = u.id and x.estado <> 'pending'
      order by x.actualizado_en desc
      limit 1
    ) s on true
    left join lateral (
      select min(y.fecha) as primer_pago
      from public.pagos y
      where y.suscripcion_id = s.mp_id and y.estado = 'approved'
    ) pg on true
    where not exists (select 1 from public.administradores a where a.usuario_id = u.id)
      and (not p_solo_completo or p.plan = 'completo')
      and (texto is null
           or u.email ilike '%' || texto || '%'
           or p.nombre ilike '%' || texto || '%')
    order by u.created_at desc
    limit 50;
end;
$$;
revoke execute on function public.admin_usuarios(text, boolean) from public, anon;
grant execute on function public.admin_usuarios(text, boolean) to authenticated;