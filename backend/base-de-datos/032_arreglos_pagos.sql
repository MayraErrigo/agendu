-- 032 · Arreglos de pagos (revisión de seguridad):
--  1. Una suscripción devuelta (arrepentimiento) nunca vuelve a dar el plan completo, aunque llegue otro aviso.
--  2. No se puede borrar la cuenta con una suscripción activa (primero se cancela).
--  3. Anotar una suscripción devuelve cuántas activas tiene el alumno (para avisar si quedó pagando dos veces).
--  4. Un arrepentimiento solo se puede marcar "devuelto" si estaba confirmado o con error.
-- Se puede correr más de una vez.

alter table public.suscripciones add column if not exists devuelta boolean not null default false;

-- 1a. El plan no cuenta suscripciones devueltas.
create or replace function public.recalcular_plan(p_usuario uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_usuario is null then
    return;
  end if;
  if exists (
    select 1 from public.suscripciones
    where usuario_id = p_usuario
      and not devuelta
      and (estado = 'authorized' or pago_hasta > now())
  ) then
    update public.perfiles set plan = 'completo' where id = p_usuario and plan <> 'completo';
  elsif exists (
    select 1 from public.suscripciones
    where usuario_id = p_usuario and estado in ('authorized', 'paused', 'cancelled')
  ) then
    update public.perfiles set plan = 'gratis' where id = p_usuario and plan <> 'gratis';
  end if;
end;
$$;
revoke execute on function public.recalcular_plan(uuid) from public, anon, authenticated;

-- 1b y 3. Anotar una suscripción: si fue devuelta, la fecha "pago hasta" ya no cambia.
--         Devuelve cuántas suscripciones activas (no devueltas) tiene el alumno.
drop function if exists public.aplicar_suscripcion(text, text, uuid, text, numeric, timestamptz);
create function public.aplicar_suscripcion(
  p_clave      text,
  p_mp_id      text,
  p_usuario    uuid,
  p_estado     text,
  p_monto      numeric,
  p_pago_hasta timestamptz
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  dueno uuid;
  activas integer;
begin
  if not public.secreto_valido('pagos', p_clave) then
    raise exception 'clave_invalida' using errcode = '42501';
  end if;
  if p_estado not in ('pending', 'authorized', 'paused', 'cancelled') then
    raise exception 'estado_invalido' using errcode = '22023';
  end if;

  select usuario_id into dueno from public.suscripciones where mp_id = p_mp_id;
  -- Una suscripción nunca cambia de dueño.
  if dueno is not null and p_usuario is not null and dueno <> p_usuario then
    raise exception 'otro_usuario' using errcode = '42501';
  end if;

  insert into public.suscripciones (mp_id, usuario_id, estado, monto, pago_hasta)
  values (p_mp_id, p_usuario, p_estado, p_monto, p_pago_hasta)
  on conflict (mp_id) do update set
    usuario_id     = coalesce(public.suscripciones.usuario_id, excluded.usuario_id),
    estado         = excluded.estado,
    monto          = coalesce(excluded.monto, public.suscripciones.monto),
    pago_hasta     = case
                       when public.suscripciones.devuelta then public.suscripciones.pago_hasta
                       else coalesce(excluded.pago_hasta, public.suscripciones.pago_hasta)
                     end,
    actualizado_en = now();

  dueno := coalesce(dueno, p_usuario);
  perform public.recalcular_plan(dueno);

  select count(*) into activas
  from public.suscripciones
  where usuario_id = dueno and estado = 'authorized' and not devuelta;
  return activas;
end;
$$;
revoke execute on function public.aplicar_suscripcion(text, text, uuid, text, numeric, timestamptz) from public;
grant execute on function public.aplicar_suscripcion(text, text, uuid, text, numeric, timestamptz) to anon, authenticated;

-- 1c. El vencimiento diario tampoco cuenta las devueltas.
create or replace function public.vencer_suscripciones()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  cantidad integer := 0;
  uid uuid;
begin
  for uid in
    select p.id from public.perfiles p
    where p.plan = 'completo'
      and exists (select 1 from public.suscripciones s where s.usuario_id = p.id)
      and not exists (
        select 1 from public.suscripciones s
        where s.usuario_id = p.id and not s.devuelta and (s.estado = 'authorized' or s.pago_hasta > now())
      )
  loop
    perform public.recalcular_plan(uid);
    cantidad := cantidad + 1;
  end loop;
  return cantidad;
end;
$$;
revoke execute on function public.vencer_suscripciones() from public, anon, authenticated;

-- 1d y 4. Cerrar un arrepentimiento: "devuelto" marca sus suscripciones como devueltas,
--         y solo se puede desde "confirmado" o "error".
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
  if p_estado in ('devuelto', 'error') and pedido.estado not in ('confirmado', 'error') then
    raise exception 'estado_no_permite' using errcode = '22023';
  end if;
  if p_estado = 'rechazado' and pedido.estado not in ('pendiente', 'confirmado', 'error') then
    raise exception 'estado_no_permite' using errcode = '22023';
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

-- 2. Borrar la cuenta: no con una suscripción activa (la app la cancela antes).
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
  if exists (select 1 from public.administradores where usuario_id = uid) then
    raise exception 'cuenta_admin' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.suscripciones
    where usuario_id = uid and estado in ('authorized', 'paused', 'pending')
  ) then
    raise exception 'suscripcion_activa' using errcode = 'P0001';
  end if;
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