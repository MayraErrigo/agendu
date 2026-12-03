-- 030 · Confirmar a mano un arrepentimiento (cuando el alumno lo pidió sin iniciar sesión).
-- Las administradoras le escriben al mail del pedido; si responde desde ese mail, lo confirman desde el panel.
-- La función busca la cuenta con ese mail, deja el pedido "confirmado" y queda en el registro.
-- Se puede correr más de una vez.

create or replace function public.admin_confirmar_arrepentimiento(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  pedido record;
  cuenta uuid;
begin
  if not public.es_admin() then
    raise exception 'solo_admin' using errcode = '42501';
  end if;
  select * into pedido from public.arrepentimientos where id = p_id;
  if not found or pedido.estado <> 'pendiente' then
    raise exception 'no_pendiente' using errcode = '22023';
  end if;
  select id into cuenta from auth.users where lower(email) = lower(pedido.email) limit 1;
  if cuenta is null then
    raise exception 'sin_cuenta' using errcode = '22023';
  end if;

  update public.arrepentimientos
  set estado = 'confirmado', confirmado_en = now(), usuario_id = cuenta
  where id = p_id;

  insert into public.registro_admin (admin_id, accion, detalle)
  values (auth.uid(), 'confirmar_arrepentimiento', jsonb_build_object('codigo', pedido.codigo));
  return cuenta;
end;
$$;
revoke execute on function public.admin_confirmar_arrepentimiento(uuid) from public, anon;
grant execute on function public.admin_confirmar_arrepentimiento(uuid) to authenticated;