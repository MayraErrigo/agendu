-- 024 · Panel de administración.
-- Solo las administradoras (anotadas a mano en la tabla "administradores") pueden usarlo,
-- y además tienen que haber entrado con verificación en dos pasos (código del celular).
-- Leer: con políticas. Cambiar algo: solo con funciones que revisan permisos y dejan registro.
-- Se puede correr más de una vez.

-- 1. Quiénes son administradoras. Nadie puede leer ni tocar esta tabla desde la app.
create table if not exists public.administradores (
  usuario_id  uuid primary key references auth.users (id) on delete cascade,
  creado_en   timestamptz not null default now()
);
alter table public.administradores enable row level security;
revoke all on public.administradores from anon, authenticated;

-- 2. ¿Quien está usando la app es administradora y entró con el código del celular (aal2)?
create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.administradores where usuario_id = auth.uid())
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;
revoke execute on function public.es_admin() from public, anon;
grant execute on function public.es_admin() to authenticated;

-- ¿Es administradora, aunque todavía no haya puesto el código? (para mandarla a activarlo)
create or replace function public.es_administradora()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.administradores where usuario_id = auth.uid());
$$;
revoke execute on function public.es_administradora() from public, anon;
grant execute on function public.es_administradora() to authenticated;

-- 3. Registro: cada cosa que hace una administradora queda anotada (quién, qué y cuándo).
create table if not exists public.registro_admin (
  id         bigint generated always as identity primary key,
  admin_id   uuid references auth.users (id) on delete set null,
  accion     text not null,
  detalle    jsonb,
  creado_en  timestamptz not null default now()
);
alter table public.registro_admin enable row level security;
revoke all on public.registro_admin from anon, authenticated;
grant select on public.registro_admin to authenticated;
drop policy if exists "Admin ve el registro" on public.registro_admin;
create policy "Admin ve el registro" on public.registro_admin
  for select to authenticated using ((select public.es_admin()));

-- 4. Lo que las administradoras pueden leer: reportes, opiniones y pedidos de arrepentimiento.
drop policy if exists "Admin ve reportes" on public.reportes;
create policy "Admin ve reportes" on public.reportes
  for select to authenticated using ((select public.es_admin()));

grant select on public.arrepentimientos to authenticated;
drop policy if exists "Admin ve arrepentimientos" on public.arrepentimientos;
create policy "Admin ve arrepentimientos" on public.arrepentimientos
  for select to authenticated using ((select public.es_admin()));

-- 5. Resumen para la portada del panel.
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
    'usuarios',          (select count(*) from auth.users),
    'nuevos_7_dias',     (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'plan_completo',     (select count(*) from public.perfiles where plan = 'completo'),
    'reportes',          (select count(*) from public.reportes where tipo <> 'opinion' and estado = 'pendiente'),
    'opiniones',         (select count(*) from public.reportes where tipo = 'opinion' and estado = 'pendiente'),
    'arrepentimientos',  (select count(*) from public.arrepentimientos where estado = 'pendiente')
  );
end;
$$;
revoke execute on function public.admin_resumen() from public, anon;
grant execute on function public.admin_resumen() to authenticated;

-- 6. Buscar usuarios por mail o nombre (los 50 más nuevos que coinciden).
create or replace function public.admin_usuarios(p_busqueda text default null)
returns table (id uuid, email text, nombre text, plan text, plan_estudio text, creado_en timestamptz)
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
    select u.id, u.email::text, p.nombre, p.plan, p.plan_id, u.created_at
    from auth.users u
    left join public.perfiles p on p.id = u.id
    where texto is null
       or u.email ilike '%' || texto || '%'
       or p.nombre ilike '%' || texto || '%'
    order by u.created_at desc
    limit 50;
end;
$$;
revoke execute on function public.admin_usuarios(text) from public, anon;
grant execute on function public.admin_usuarios(text) to authenticated;

-- 7. Cambiar el plan de alguien a mano (el espacio para archivos se ajusta solo, ver 023).
create or replace function public.admin_cambiar_plan(p_usuario uuid, p_plan text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  anterior text;
begin
  if not public.es_admin() then
    raise exception 'solo_admin' using errcode = '42501';
  end if;
  if p_plan not in ('gratis', 'completo') then
    raise exception 'plan_invalido' using errcode = '22023';
  end if;
  select plan into anterior from public.perfiles where id = p_usuario;
  if not found then
    raise exception 'usuario_inexistente' using errcode = '22023';
  end if;
  update public.perfiles set plan = p_plan where id = p_usuario;
  insert into public.registro_admin (admin_id, accion, detalle)
  values (auth.uid(), 'cambiar_plan', jsonb_build_object('usuario', p_usuario, 'antes', anterior, 'despues', p_plan));
end;
$$;
revoke execute on function public.admin_cambiar_plan(uuid, text) from public, anon;
grant execute on function public.admin_cambiar_plan(uuid, text) to authenticated;

-- 8. Marcar un reporte u opinión como incorporado o descartado.
create or replace function public.admin_estado_reporte(p_id uuid, p_estado text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'solo_admin' using errcode = '42501';
  end if;
  if p_estado not in ('pendiente', 'incorporado', 'descartado') then
    raise exception 'estado_invalido' using errcode = '22023';
  end if;
  update public.reportes set estado = p_estado where id = p_id;
  insert into public.registro_admin (admin_id, accion, detalle)
  values (auth.uid(), 'estado_reporte', jsonb_build_object('reporte', p_id, 'estado', p_estado));
end;
$$;
revoke execute on function public.admin_estado_reporte(uuid, text) from public, anon;
grant execute on function public.admin_estado_reporte(uuid, text) to authenticated;

-- Para anotar a una administradora (lo corrés vos, con el mail de cada una):
--   insert into public.administradores (usuario_id)
--   select id from auth.users where email = 'MAIL'
--   on conflict do nothing;