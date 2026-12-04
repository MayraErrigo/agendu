-- 034 · Panel → ficha de un alumno: todo lo suyo en un solo lugar, para decidir rápido.
-- Quién es, cuánto usa Agendu, sus suscripciones, cobros, arrepentimientos, reportes y opiniones.
-- Solo para administradoras con el código del celular (es_admin). Solo lee: no cambia nada.
-- Se puede correr más de una vez.

create or replace function public.admin_ficha_usuario(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  resultado jsonb;
begin
  if not public.es_admin() then
    raise exception 'solo_admin' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users where id = p_id) then
    return null;
  end if;

  select jsonb_build_object(
    'datos', (
      select jsonb_build_object(
        'id', u.id,
        'email', u.email,
        'nombre', p.nombre,
        'plan', coalesce(p.plan, 'gratis'),
        'carrera', case when pl.id is null then null else c.nombre || ' · ' || pl.nombre end,
        'creado_en', u.created_at,
        'ultimo_ingreso', u.last_sign_in_at,
        'es_admin', exists (select 1 from public.administradores a where a.usuario_id = u.id)
      )
      from auth.users u
      left join public.perfiles p on p.id = u.id
      left join public.planes pl on pl.id = p.plan_id
      left join public.carreras c on c.id = pl.carrera_id
      where u.id = p_id
    ),
    'uso', jsonb_build_object(
      'materias_con_estado', (select count(*) from public.estados_materias e where e.usuario_id = p_id and e.estado <> 'pendiente'),
      'tareas',   (select count(*) from public.tareas t where t.usuario_id = p_id),
      'fechas',   (select count(*) from public.fechas f where f.usuario_id = p_id),
      'archivos', (select count(*) from public.archivos a where a.usuario_id = p_id and a.estado = 'listo'),
      'espacio_usado', (select coalesce(sum(a.tamano), 0) from public.archivos a where a.usuario_id = p_id and a.estado = 'listo'),
      'espacio_limite', (select p.limite_bytes from public.perfiles p where p.id = p_id),
      'calendario', (select k.origen from public.conexiones_calendario k where k.usuario_id = p_id)
    ),
    'suscripciones', coalesce((
      select jsonb_agg(jsonb_build_object(
        'mp_id', s.mp_id, 'estado', s.estado, 'monto', s.monto, 'creado_en', s.creado_en,
        'actualizado_en', s.actualizado_en, 'pago_hasta', s.pago_hasta, 'devuelta', s.devuelta
      ) order by s.creado_en desc)
      from public.suscripciones s where s.usuario_id = p_id
    ), '[]'::jsonb),
    'pagos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'mp_id', g.mp_id, 'suscripcion_id', g.suscripcion_id, 'monto', g.monto, 'estado', g.estado, 'fecha', coalesce(g.fecha, g.creado_en),
        'devuelto', g.devuelto
      ) order by coalesce(g.fecha, g.creado_en) desc)
      from public.pagos g
      where g.usuario_id = p_id
         or g.suscripcion_id in (select s.mp_id from public.suscripciones s where s.usuario_id = p_id)
    ), '[]'::jsonb),
    'arrepentimientos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'codigo', r.codigo, 'estado', r.estado, 'motivo', r.motivo, 'creado_en', r.creado_en,
        'resuelto_en', r.resuelto_en, 'motivo_rechazo', r.motivo_rechazo
      ) order by r.creado_en desc)
      from public.arrepentimientos r where r.usuario_id = p_id
    ), '[]'::jsonb),
    'reportes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tipo', x.tipo, 'categoria', x.categoria, 'materia_nombre', x.materia_nombre, 'detalle', x.detalle,
        'estado', x.estado, 'creado_en', x.creado_en
      ) order by x.creado_en desc)
      from public.reportes x where x.usuario_id = p_id
    ), '[]'::jsonb)
  ) into resultado;

  return resultado;
end;
$$;
revoke execute on function public.admin_ficha_usuario(uuid) from public, anon;
grant execute on function public.admin_ficha_usuario(uuid) to authenticated;