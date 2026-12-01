-- 023 · Espacio para archivos según el plan.
-- Plan gratis:    20 MB en total, hasta 10 MB por archivo (y hasta 7 archivos, ver 022).
-- Plan completo: 200 MB en total, hasta 25 MB por archivo.
-- Cuando alguien pasa a completo (o vuelve a gratis), el espacio cambia solo.
-- Se puede correr más de una vez.

-- 1. Los alumnos nuevos arrancan con el espacio del plan gratis.
alter table public.perfiles alter column limite_bytes set default 20971520;     -- 20 MB
alter table public.perfiles alter column max_archivo_bytes set default 10485760; -- 10 MB

-- 2. Protección del perfil (igual que en el 022) + el espacio se ajusta cuando cambia el plan.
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

  if new.plan is distinct from old.plan then
    if new.plan = 'completo' then
      new.limite_bytes := 209715200;     -- 200 MB
      new.max_archivo_bytes := 26214400; -- 25 MB
    else
      new.limite_bytes := 20971520;      -- 20 MB
      new.max_archivo_bytes := 10485760; -- 10 MB
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.proteger_perfil() from public, anon, authenticated;

-- 3. Los alumnos que ya existen: cada uno con el espacio de su plan.
--    (Si alguien con plan gratis ya tiene más de 20 MB, no se le borra nada: solo no puede subir más.)
update public.perfiles set limite_bytes = 20971520, max_archivo_bytes = 10485760 where plan = 'gratis';
update public.perfiles set limite_bytes = 209715200, max_archivo_bytes = 26214400 where plan = 'completo';