-- 033 · Cerrar un arrepentimiento sin devolución ("atendido"):
-- para cuando no hay ningún cobro que devolver (por ejemplo, ya se le devolvió antes o nunca llegó a pagar).
-- La suscripción ya quedó cancelada al confirmar el pedido; acá solo se cierra el pedido.
-- Se puede correr más de una vez.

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
  if p_estado not in ('devuelto', 'rechazado', 'error', 'atendido') then
    raise exception 'estado_invalido' using errcode = '22023';
  end if;
  select * into pedido from public.arrepentimientos where id = p_id;
  if not found then
    raise exception 'pedido_inexistente' using errcode = '22023';
  end if;
  if p_estado in ('devuelto', 'error') and pedido.estado not in ('confirmado', 'error') then
    raise exception 'estado_no_permite' using errcode = '22023';
  end if;
  if p_estado in ('rechazado', 'atendido') and pedido.estado not in ('pendiente', 'confirmado', 'error') then
    raise exception 'estado_no_permite' using errcode = '22023';
  end if;

  update public.arrepentimientos set
    estado         = p_estado,
    resuelto_en    = case when p_estado = 'error' then resuelto_en else now() end,
    resuelto_por   = auth.uid(),
    motivo_rechazo = case when p_estado in ('rechazado', 'atendido') then left(p_texto, 500) else motivo_rechazo end,
    error_texto    = case when p_estado = 'error' then left(p_texto, 1000) else null end
  where id = p_id;

  if p_estado = 'devuelto' and pedido.usuario_id is not null then
    update public.suscripciones
    set estado = 'cancelled', pago_hasta = now(), devuelta = true, actualizado_en = now()
    where usuario_id = pedido.usuario_id;
    perform public.recalcular_plan(pedido.usuario_id);
  end if;

  insert into public.registro_admin (admin_id, accion, detalle)
  values (auth.uid(), 'arrepentimiento', jsonb_build_object('codigo', pedido.codigo, 'estado', p_estado));
end;
$$;
revoke execute on function public.admin_resolver_arrepentimiento(uuid, text, text) from public, anon;
grant execute on function public.admin_resolver_arrepentimiento(uuid, text, text) to authenticated;