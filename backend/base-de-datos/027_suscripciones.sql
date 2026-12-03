-- 027 · Suscripciones y pagos con Mercado Pago (opción C).
-- La app nunca usa la clave secreta de Supabase: los cambios de plan por pagos los hace una función
-- protegida por una "clave de pagos" propia. Esa clave solo sirve para esto: anotar suscripciones y cobros
-- y cambiar planes. No puede leer ni borrar datos de nadie.
-- Se puede correr más de una vez.

create extension if not exists pgcrypto with schema extensions;

-- 1. Claves guardadas en la base (solo su "huella", nunca la clave en sí). Nadie las puede leer desde la app.
create table if not exists public.secretos (
  nombre  text primary key,
  hash    text not null
);
alter table public.secretos enable row level security;
revoke all on public.secretos from anon, authenticated;

create or replace function public.secreto_valido(p_nombre text, p_clave text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.secretos
    where nombre = p_nombre
      and hash = encode(extensions.digest(coalesce(p_clave, ''), 'sha256'), 'hex')
  );
$$;
revoke execute on function public.secreto_valido(text, text) from public, anon, authenticated;

-- 2. Suscripciones: una fila por suscripción de Mercado Pago.
create table if not exists public.suscripciones (
  mp_id           text primary key,                                   -- número de la suscripción en Mercado Pago
  usuario_id      uuid references auth.users (id) on delete set null,
  estado          text not null,                                      -- pending, authorized, paused, cancelled
  monto           numeric(12, 2),
  pago_hasta      timestamptz,                                        -- hasta cuándo tiene el plan pagado
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);
create index if not exists suscripciones_usuario on public.suscripciones (usuario_id);
alter table public.suscripciones enable row level security;
revoke all on public.suscripciones from anon, authenticated;
grant select on public.suscripciones to authenticated;
drop policy if exists "Veo mis suscripciones" on public.suscripciones;
create policy "Veo mis suscripciones" on public.suscripciones
  for select to authenticated using ((select auth.uid()) = usuario_id or (select public.es_admin()));

-- 3. Cobros: una fila por cada cobro mensual.
create table if not exists public.pagos (
  mp_id           text primary key,                                   -- número del cobro de la suscripción
  mp_pago_id      text,                                               -- número del pago (para devolverlo)
  suscripcion_id  text references public.suscripciones (mp_id) on delete set null,
  usuario_id      uuid references auth.users (id) on delete set null,
  monto           numeric(12, 2),
  estado          text,
  fecha           timestamptz,
  devuelto        boolean not null default false,
  creado_en       timestamptz not null default now()
);
create index if not exists pagos_usuario on public.pagos (usuario_id);
alter table public.pagos enable row level security;
revoke all on public.pagos from anon, authenticated;
grant select on public.pagos to authenticated;
drop policy if exists "Veo mis pagos" on public.pagos;
create policy "Veo mis pagos" on public.pagos
  for select to authenticated using ((select auth.uid()) = usuario_id or (select public.es_admin()));

-- 4. El plan de un alumno según sus suscripciones.
--    Completo: si tiene una suscripción activa o ya pagada hasta una fecha futura.
--    Gratis: si tuvo suscripción y ya no le queda ninguna vigente.
--    A quien nunca tuvo suscripción (por ejemplo, plan completo dado a mano) no se lo toca.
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

-- 5. Anotar el estado de una suscripción (lo llaman el aviso de Mercado Pago y la app, con la clave de pagos).
create or replace function public.aplicar_suscripcion(
  p_clave      text,
  p_mp_id      text,
  p_usuario    uuid,
  p_estado     text,
  p_monto      numeric,
  p_pago_hasta timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  dueno uuid;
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
    pago_hasta     = coalesce(excluded.pago_hasta, public.suscripciones.pago_hasta),
    actualizado_en = now();

  perform public.recalcular_plan(coalesce(dueno, p_usuario));
end;
$$;
revoke execute on function public.aplicar_suscripcion(text, text, uuid, text, numeric, timestamptz) from public;
grant execute on function public.aplicar_suscripcion(text, text, uuid, text, numeric, timestamptz) to anon, authenticated;

-- 6. Anotar un cobro mensual (lo llama el aviso de Mercado Pago, con la clave de pagos).
create or replace function public.registrar_pago(
  p_clave       text,
  p_mp_id       text,
  p_mp_pago_id  text,
  p_suscripcion text,
  p_monto       numeric,
  p_estado      text,
  p_fecha       timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  dueno uuid;
begin
  if not public.secreto_valido('pagos', p_clave) then
    raise exception 'clave_invalida' using errcode = '42501';
  end if;
  select usuario_id into dueno from public.suscripciones where mp_id = p_suscripcion;

  insert into public.pagos (mp_id, mp_pago_id, suscripcion_id, usuario_id, monto, estado, fecha)
  values (
    p_mp_id,
    p_mp_pago_id,
    case when exists (select 1 from public.suscripciones where mp_id = p_suscripcion) then p_suscripcion end,
    dueno,
    p_monto,
    p_estado,
    p_fecha
  )
  on conflict (mp_id) do update set
    mp_pago_id = coalesce(excluded.mp_pago_id, public.pagos.mp_pago_id),
    estado     = excluded.estado,
    monto      = coalesce(excluded.monto, public.pagos.monto),
    fecha      = coalesce(excluded.fecha, public.pagos.fecha);
end;
$$;
revoke execute on function public.registrar_pago(text, text, text, text, numeric, text, timestamptz) from public;
grant execute on function public.registrar_pago(text, text, text, text, numeric, text, timestamptz) to anon, authenticated;

-- 7. Todos los días: quien tuvo suscripción y ya no tiene ninguna vigente, pasa a gratis.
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
        where s.usuario_id = p.id and (s.estado = 'authorized' or s.pago_hasta > now())
      )
  loop
    perform public.recalcular_plan(uid);
    cantidad := cantidad + 1;
  end loop;
  return cantidad;
end;
$$;
revoke execute on function public.vencer_suscripciones() from public, anon, authenticated;