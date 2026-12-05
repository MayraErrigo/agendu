-- 036 · Panel → Usuarios: lista con filtros, situación de cada uno, carrera con nombre, último ingreso y "ver más".
-- Situación (la calcula la base, así es igual en todos lados):
--   pagando       suscripción activa
--   pausado       Mercado Pago no pudo cobrarle
--   baja_vigente  dio de baja, pero todavía tiene el plan pagado
--   baja          dio de baja y ya venció
--   devuelto      se arrepintió y se le devolvió el dinero
--   regalado      plan completo dado a mano, sin suscripción
--   gratis        nunca pagó (o abrió el pago y no lo terminó)
-- Filtros: todos, pagando, problema, baja (baja_vigente + baja), devuelto, gratis.
-- Cantidad: cuántos mostrar (50, 100, 150… con "Ver más"); devuelve uno de más para saber si hay más.
-- Es una función nueva (admin_usuarios_lista): la anterior (admin_usuarios) queda como estaba.
-- Se puede correr más de una vez.

drop function if exists public.admin_usuarios_lista(text, text, integer);

create function public.admin_usuarios_lista(
  p_busqueda text default null,
  p_filtro   text default 'todos',
  p_cantidad integer default 50
)
returns table (
  id              uuid,
  email           text,
  nombre          text,
  plan            text,
  carrera         text,
  creado_en       timestamptz,
  ultimo_ingreso  timestamptz,
  situacion       text,
  pago_hasta      timestamptz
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
  if coalesce(p_filtro, 'todos') not in ('todos', 'pagando', 'problema', 'baja', 'devuelto', 'gratis') then
    raise exception 'filtro_invalido' using errcode = '22023';
  end if;

  return query
    with base as (
      select u.id, u.email::text as email, p.nombre, coalesce(p.plan, 'gratis') as plan,
             case when pl.id is null then null else c.nombre || ' · ' || pl.nombre end as carrera,
             u.created_at, u.last_sign_in_at,
             s.estado as s_estado, s.devuelta as s_devuelta, s.pago_hasta as s_pago_hasta
      from auth.users u
      left join public.perfiles p on p.id = u.id
      left join public.planes pl on pl.id = p.plan_id
      left join public.carreras c on c.id = pl.carrera_id
      -- La suscripción que cuenta: la más reciente que llegó a pagarse (o que está activa o pausada).
      -- Las que quedaron a medio pagar no cuentan.
      left join lateral (
        select x.estado, x.devuelta, x.pago_hasta
        from public.suscripciones x
        where x.usuario_id = u.id
          and (x.estado in ('authorized', 'paused') or x.devuelta
               or exists (select 1 from public.pagos g where g.suscripcion_id = x.mp_id and g.estado in ('approved', 'refunded')))
        order by x.actualizado_en desc
        limit 1
      ) s on true
      where not exists (select 1 from public.administradores a where a.usuario_id = u.id)
        and (texto is null or u.email ilike '%' || texto || '%' or p.nombre ilike '%' || texto || '%')
    ),
    con_situacion as (
      select b.*,
             case
               when b.s_estado = 'authorized' and not b.s_devuelta then 'pagando'
               when b.s_estado = 'paused' then 'pausado'
               when b.s_devuelta then 'devuelto'
               when b.s_estado = 'cancelled' and b.s_pago_hasta > now() then 'baja_vigente'
               when b.s_estado = 'cancelled' then 'baja'
               when b.plan = 'completo' then 'regalado'
               else 'gratis'
             end as sit
      from base b
    )
    select cs.id, cs.email, cs.nombre, cs.plan, cs.carrera, cs.created_at, cs.last_sign_in_at, cs.sit, cs.s_pago_hasta
    from con_situacion cs
    where case coalesce(p_filtro, 'todos')
            when 'todos'    then true
            when 'pagando'  then cs.sit = 'pagando'
            when 'problema' then cs.sit = 'pausado'
            when 'baja'     then cs.sit in ('baja_vigente', 'baja')
            when 'devuelto' then cs.sit = 'devuelto'
            when 'gratis'   then cs.sit = 'gratis'
          end
    order by cs.created_at desc
    limit least(greatest(coalesce(p_cantidad, 50), 1), 1000) + 1; -- uno de más: si vuelve, hay "ver más"
end;
$$;
revoke execute on function public.admin_usuarios_lista(text, text, integer) from public, anon;
grant execute on function public.admin_usuarios_lista(text, text, integer) to authenticated;