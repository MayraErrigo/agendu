-- 028 · Todos los días a las 3 de la mañana (hora de Argentina): pasa a gratis a quien se le venció la suscripción.
-- Antes de correrlo: en Supabase, Database → Extensions, activá "pg_cron".
-- Se puede correr más de una vez.

select cron.unschedule('vencer-suscripciones')
where exists (select 1 from cron.job where jobname = 'vencer-suscripciones');

select cron.schedule('vencer-suscripciones', '0 6 * * *', $$select public.vencer_suscripciones()$$);