-- Optional deployment step ONLY after the existing pg_cron extension and isolated schema are verified.
-- A unique SHARE job, executed by its installer; does not modify any existing job.
-- Run as schema owner. No extension installation, no shared-role changes.
do $$
begin
 if not exists(select 1 from pg_extension where extname='pg_cron') then
  raise exception 'Existing pg_cron required; do not install automatically';
 end if;
 if to_regprocedure('share_web_private.expire_state()') is null then
  raise exception 'SHARE web expiry function missing';
 end if;
 if exists(select 1 from cron.job where jobname='share-web-expire-v1') then
  raise exception 'SHARE cleanup job already exists; inspect instead of replacing';
 end if;
 perform cron.schedule('share-web-expire-v1','* * * * *','select share_web_private.expire_state()');
end $$;
