-- 029 · Arrepentimiento con devolución: el alumno confirma que es el dueño, y una administradora aprueba la devolución.
-- Estados de un pedido:
--   pendiente  → lo pidió, falta que confirme que es el dueño de la cuenta (por mail o con su sesión)
--   confirmado → confirmó; ya se canceló la suscripción; espera la aprobación de una administradora
--   devuelto   → se devolvió el dinero y pasó al plan gratis
--   rechazado  → una administradora lo rechazó (con motivo)
--   error      → la devolución falló en Mercado Pago; hay que revisarlo y reintentar
--   atendido   → pedidos viejos atendidos a mano (antes de este cambio)
-- Se puede correr más de una vez.

alter table public.arrepentimientos drop constraint if exists arrepentimientos_estado_check;
alter table public.arrepentimientos add constraint arrepentimientos_estado_check
  check (estado in ('pendiente', 'confirmado', 'devuelto', 'rechazado', 'error', 'atendido'));

alter table public.arrepentimientos add column if not exists confirmado_en  timestamptz;
alter table public.arrepentimientos add column if not exists resuelto_en    timestamptz;
alter table public.arrepentimientos add column if not exists resuelto_por   uuid references auth.users (id) on delete set null;
alter table public.arrepentimientos add column if not exists motivo_rechazo text check (char_length(motivo_rechazo) <= 500);
alter table public.arrepentimientos add column if not exists error_texto    text;

alter table public.pagos add column if not exists devolucion_id text;

-- 1. El alumno confirma que el pedido es suyo: el mail del pedido tiene que ser el de su sesión.
create or replace function public.confirmar_arrepentimiento(p_codigo text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  pedido record;
  mail text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null then
    raise exception 'sin_sesion' using errcode = '42501';
  end if;
  select * into pedido from public.arrepentimientos where codigo = upper(trim(coalesce(p_codigo, '')));
  if not found or lower(pedido.email) <> mail then
    raise exception 'no_coincide' using errcode = '42501';
  end if;
  if pedido.estado <> 'pendiente' then
    return pedido.estado; -- ya estaba confirmado (o resuelto): no se hace nada de nuevo
  end if;
  update public.arrepentimientos
  set estado = 'confirmado', confirmado_en = now(), usuario_id = auth.uid()
  where id = pedido.id;
  return 'confirmado_ahora';
end;
$$;
revoke execute on function public.confirmar_arrepentimiento(text) from public, anon;
grant execute on function public.confirmar_arrepentimiento(text) to authenticated;

-- 2. Anotar que un cobro se devolvió (lo hace el panel, después de que Mercado Pago confirma la devolución).
create or replace function public.admin_marcar_pago_devuelto(p_pago text, p_devolucion text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'solo_admin' using errcode = '42501';
  end if;
  update public.pagos set devuelto = true, devolucion_id = p_devolucion where mp_id = p_pago;
  insert into public.registro_admin (admin_id, accion, detalle)
  values (auth.uid(), 'devolucion', jsonb_build_object('pago', p_pago, 'devolucion', p_devolucion));
end;
$$;
revoke execute on function public.admin_marcar_pago_devuelto(text, text) from public, anon;
grant execute on function public.admin_marcar_pago_devuelto(text, text) to authenticated;

-- 3. Cerrar un pedido: devuelto, rechazado o con error.
--    Devuelto: la suscripción queda cancelada y vencida hoy, y el alumno pasa al plan gratis.
create or replace function public.admin_resolver_arrepentimiento(p_id uuid, p_estado text, p_texto text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pedido record;
begin
  if not public.es_admin() then
    raise exception 'solo_admin' using errcode = '42501';
  end if;
  if p_estado not in ('devuelto', 'rechazado', 'error') then
    raise exception 'estado_invalido' using errcode = '22023';
  end if;
  select * into pedido from public.arrepentimientos where id = p_id;
  if not found then
    raise exception 'pedido_inexistente' using errcode = '22023';
  end if;

  update public.arrepentimientos set
    estado         = p_estado,
    resuelto_en    = case when p_estado = 'error' then resuelto_en else now() end,
    resuelto_por   = auth.uid(),
    motivo_rechazo = case when p_estado = 'rechazado' then left(p_texto, 500) else motivo_rechazo end,
    error_texto    = case when p_estado = 'error' then left(p_texto, 1000) else null end
  where id = p_id;

  if p_estado = 'devuelto' and pedido.usuario_id is not null then
    update public.suscripciones
    set estado = 'cancelled', pago_hasta = now(), actualizado_en = now()
    where usuario_id = pedido.usuario_id;
    perform public.recalcular_plan(pedido.usuario_id);
  end if;

  insert into public.registro_admin (admin_id, accion, detalle)
  values (auth.uid(), 'arrepentimiento', jsonb_build_object('codigo', pedido.codigo, 'estado', p_estado));
end;
$$;
revoke execute on function public.admin_resolver_arrepentimiento(uuid, text, text) from public, anon;
grant execute on function public.admin_resolver_arrepentimiento(uuid, text, text) to authenticated;

-- 4. Resumen del panel: pedidos para revisar y devoluciones con error.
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
    'arrepentimientos',  (select count(*) from public.arrepentimientos where estado = 'confirmado'),
    'devoluciones_error', (select count(*) from public.arrepentimientos where estado = 'error')
  );
end;
$$;
revoke execute on function public.admin_resumen() from public, anon;
grant execute on function public.admin_resumen() to authenticated;