-- 022 · Plan gratis y plan completo (las "trabas").
-- Plan gratis: tareas, parciales y fechas en 2 materias por cuatrimestre (las elige el alumno) y hasta 7 archivos.
-- Plan completo: todo. El plan lo cambia solo el sistema de pagos (o vos desde Supabase), nunca el alumno.
-- Se puede correr más de una vez (también si ya corriste la versión anterior, la de 1 materia).

-- 1. El plan de cada alumno.
alter table public.perfiles add column if not exists plan text not null default 'gratis';
alter table public.perfiles drop constraint if exists perfiles_plan_check;
alter table public.perfiles add constraint perfiles_plan_check check (plan in ('gratis', 'completo'));

-- 2. El cuatrimestre actual, por ejemplo '2026-2'. De enero a julio es el 1, de agosto a diciembre el 2.
create or replace function public.periodo_actual()
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(now() at time zone 'America/Argentina/Cordoba', 'YYYY')
    || case when extract(month from now() at time zone 'America/Argentina/Cordoba') <= 7 then '-1' else '-2' end;
$$;
grant execute on function public.periodo_actual() to authenticated;

-- 3. Las materias que eligió cada alumno con el plan gratis, por cuatrimestre.
--    Se eligen; no se cambian ni se borran hasta el cuatrimestre siguiente.
create table if not exists public.materias_libres (
  usuario_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  materia_id  text not null references public.materias (id) on delete cascade,
  periodo     text not null default public.periodo_actual(),
  creado_en   timestamptz not null default now(),
  primary key (usuario_id, periodo, materia_id)
);

alter table public.materias_libres enable row level security;

drop policy if exists "Veo mis materias libres" on public.materias_libres;
create policy "Veo mis materias libres" on public.materias_libres
  for select to authenticated using ((select auth.uid()) = usuario_id);

drop policy if exists "Elijo mis materias libres" on public.materias_libres;
create policy "Elijo mis materias libres" on public.materias_libres
  for insert to authenticated with check ((select auth.uid()) = usuario_id);

revoke all on public.materias_libres from anon, authenticated;
grant select on public.materias_libres to authenticated;
grant insert (usuario_id, materia_id) on public.materias_libres to authenticated;

-- Si ya habías corrido la versión anterior: la materia que elegiste pasa a la tabla nueva.
drop trigger if exists antes_de_elegir_materia on public.materias_libres;
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'perfiles' and column_name = 'materia_libre'
  ) then
    execute 'insert into public.materias_libres (usuario_id, materia_id, periodo)
             select id, materia_libre, materia_libre_periodo from public.perfiles
             where materia_libre is not null and materia_libre_periodo is not null
             on conflict do nothing';
  end if;
end $$;

-- Al elegir: el cuatrimestre lo pone la base, y como mucho 2 por cuatrimestre.
create or replace function public.controlar_materia_libre()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  cantidad integer;
begin
  new.periodo := public.periodo_actual();
  -- Si llegan dos pedidos juntos del mismo alumno, se atienden de a uno.
  perform pg_advisory_xact_lock(hashtextextended(new.usuario_id::text, 0));
  select count(*) into cantidad
  from public.materias_libres
  where usuario_id = new.usuario_id and periodo = new.periodo;
  if cantidad >= 2 then
    raise exception 'limite_materia_libre' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.controlar_materia_libre() from public, anon, authenticated;

create trigger antes_de_elegir_materia
  before insert on public.materias_libres
  for each row execute function public.controlar_materia_libre();

-- 4. Protección del perfil: el alumno no puede cambiarse el plan ni sus límites de espacio.
create or replace function public.proteger_perfil()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.plan is distinct from old.plan
       or new.limite_bytes is distinct from old.limite_bytes
       or new.max_archivo_bytes is distinct from old.max_archivo_bytes then
      raise exception 'perfil_protegido' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.proteger_perfil() from public, anon, authenticated;

drop trigger if exists antes_de_cambiar_perfil on public.perfiles;
create trigger antes_de_cambiar_perfil
  before update on public.perfiles
  for each row execute function public.proteger_perfil();

-- Las columnas de la versión anterior (1 materia) ya no se usan.
alter table public.perfiles drop column if exists materia_libre;
alter table public.perfiles drop column if exists materia_libre_periodo;

-- 5. Tareas, parciales y fechas: con el plan gratis, solo en sus materias de este cuatrimestre.
create or replace function public.controlar_plan_materia()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_plan text;
begin
  select plan into v_plan from public.perfiles where id = new.usuario_id;
  if v_plan = 'completo' then
    return new;
  end if;
  if not exists (
    select 1 from public.materias_libres
    where usuario_id = new.usuario_id
      and materia_id = new.materia_id
      and periodo = public.periodo_actual()
  ) then
    raise exception 'limite_plan_materia' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.controlar_plan_materia() from public, anon, authenticated;

drop trigger if exists plan_tareas on public.tareas;
create trigger plan_tareas before insert on public.tareas
  for each row execute function public.controlar_plan_materia();

drop trigger if exists plan_fechas on public.fechas;
create trigger plan_fechas before insert on public.fechas
  for each row execute function public.controlar_plan_materia();

drop trigger if exists plan_parciales on public.parciales_materias;
create trigger plan_parciales before insert on public.parciales_materias
  for each row execute function public.controlar_plan_materia();

-- 6. Archivos: con el plan gratis, hasta 7 en total.
create or replace function public.controlar_plan_archivos()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_plan   text;
  cantidad integer;
begin
  select plan into v_plan from public.perfiles where id = new.usuario_id;
  if v_plan = 'completo' then
    return new;
  end if;
  select count(*) into cantidad from public.archivos where usuario_id = new.usuario_id;
  if cantidad >= 7 then
    raise exception 'limite_plan_archivos' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.controlar_plan_archivos() from public, anon, authenticated;

drop trigger if exists plan_archivos on public.archivos;
create trigger plan_archivos before insert on public.archivos
  for each row execute function public.controlar_plan_archivos();

-- Para darle el plan completo a mano a alguien (por ejemplo, a vos para probar):
--   update public.perfiles set plan = 'completo' where id = (select id from auth.users where email = 'MAIL');