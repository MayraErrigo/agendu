-- 035 · Panel → Resumen: "Para hacer hoy" y "Cómo va Agendu".
-- Lo pendiente (devoluciones con error, arrepentimientos, pagos con problema, reportes y opiniones)
-- y las métricas del mes calendario (en hora de Argentina), comparadas con el mes anterior.
-- No cuenta a las administradoras. Solo lee: no cambia nada.
-- Se puede correr más de una vez.

create or replace function public.admin_metricas()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  zona constant text := 'America/Argentina/Buenos_Aires';
  inicio_mes   timestamptz := date_trunc('month', now() at time zone zona) at time zone zona;
  inicio_ant   timestamptz := (date_trunc('month', now() at time zone zona) - interval '1 month') at time zone zona;
  inicio_sem   timestamptz := date_trunc('week', now() at time zone zona) at time zone zona;
  suscriptos   integer;
begin
  if not public.es_admin() then
    raise exception 'solo_admin' using errcode = '42501';
  end if;

  -- Alumnos que hoy pagan: con una suscripción activa que no fue devuelta.
  select count(distinct s.usuario_id) into suscriptos
  from public.suscripciones s
  where s.estado = 'authorized' and not s.devuelta
    and not exists (select 1 from public.administradores a where a.usuario_id = s.usuario_id);

  return jsonb_build_object(
    -- ---------- Para hacer hoy ----------
    'devoluciones_error', (select count(*) from public.arrepentimientos where estado = 'error'),
    'arrepentimientos', coalesce((
      select jsonb_agg(jsonb_build_object('codigo', r.codigo, 'estado', r.estado, 'creado_en', r.creado_en) order by r.creado_en)
      from public.arrepentimientos r where r.estado in ('confirmado', 'pendiente')
    ), '[]'::jsonb),
    'pausados', (
      select count(distinct s.usuario_id) from public.suscripciones s
      where s.estado = 'paused' and not s.devuelta
    ),
    'reportes',  (select count(*) from public.reportes where tipo <> 'opinion' and estado = 'pendiente'),
    'opiniones', (select count(*) from public.reportes where tipo = 'opinion' and estado = 'pendiente'),

    -- ---------- Cómo va Agendu ----------
    'usuarios', (
      select count(*) from auth.users u
      where not exists (select 1 from public.administradores a where a.usuario_id = u.id)
    ),
    'altas_mes', (
      select count(*) from auth.users u
      where u.created_at >= inicio_mes
        and not exists (select 1 from public.administradores a where a.usuario_id = u.id)
    ),
    'altas_mes_anterior', (
      select count(*) from auth.users u
      where u.created_at >= inicio_ant and u.created_at < inicio_mes
        and not exists (select 1 from public.administradores a where a.usuario_id = u.id)
    ),
    'activos_7_dias', (
      select count(*) from auth.users u
      where u.last_sign_in_at > now() - interval '7 days'
        and not exists (select 1 from public.administradores a where a.usuario_id = u.id)
    ),
    'suscriptos', suscriptos,
    'suscripciones_mes', (
      select count(distinct g.usuario_id) from public.pagos g
      where g.estado = 'approved' and not g.devuelto and g.fecha >= inicio_mes
        and not exists (
          select 1 from public.pagos h
          where h.usuario_id = g.usuario_id and h.estado = 'approved' and not h.devuelto and h.fecha < inicio_mes
        )
    ),
    'ingresos_mes', (
      select coalesce(sum(g.monto), 0) from public.pagos g
      where g.estado = 'approved' and not g.devuelto and g.fecha >= inicio_mes
    ),
    'ingresos_mes_anterior', (
      select coalesce(sum(g.monto), 0) from public.pagos g
      where g.estado = 'approved' and not g.devuelto and g.fecha >= inicio_ant and g.fecha < inicio_mes
    ),
    'bajas_mes', (
      select count(distinct s.usuario_id) from public.suscripciones s
      where s.estado = 'cancelled' and not s.devuelta and s.actualizado_en >= inicio_mes
        and exists (select 1 from public.pagos g where g.suscripcion_id = s.mp_id and g.estado = 'approved')
    ),
    'arrepentimientos_mes', (select count(*) from public.arrepentimientos where creado_en >= inicio_mes),
    'precio', (select precio_ars from public.precios where id = 'mensual'),

    -- Altas por semana: las últimas 12 (de lunes a domingo), de la más vieja a la actual.
    'altas_semanas', (
      select jsonb_agg(jsonb_build_object('semana', to_char(sem at time zone zona, 'YYYY-MM-DD'), 'cantidad', (
        select count(*) from auth.users u
        where u.created_at >= sem and u.created_at < sem + interval '7 days'
          and not exists (select 1 from public.administradores a where a.usuario_id = u.id)
      )) order by sem)
      from generate_series(inicio_sem - interval '11 weeks', inicio_sem, interval '1 week') as sem
    )
  );
end;
$$;
revoke execute on function public.admin_metricas() from public, anon;
grant execute on function public.admin_metricas() to authenticated;