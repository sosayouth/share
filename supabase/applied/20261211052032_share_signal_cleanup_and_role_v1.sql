begin;
create role share_signal_executor nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant usage on schema share_private to share_signal_executor;
grant select, update on share_private.signal_state to share_signal_executor;
create policy share_executor_read on share_private.signal_state for select to share_signal_executor using (id=1);
create policy share_executor_update on share_private.signal_state for update to share_signal_executor using (id=1) with check (id=1);
grant execute on function public.share_signal_v1(text,text,text,text,boolean,jsonb) to share_signal_executor;
create function share_private.expire_signal() returns integer
language plpgsql security invoker set search_path = '' as $cleanup$
declare affected integer;
begin
 update share_private.signal_state
 set room_code_hash=null,host_hash=null,viewer_hash=null,offer=null,answer=null,expires_at=null,negotiate_until=null
 where id=1 and (expires_at<=clock_timestamp() or (answer is null and negotiate_until<=clock_timestamp()));
 get diagnostics affected = row_count;
 return affected;
end;
$cleanup$;
revoke all on function share_private.expire_signal() from public,anon,authenticated,service_role,share_signal_executor;
create extension pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
select cron.schedule('share-expire-signal-v1','*/5 * * * *','select share_private.expire_signal();');
commit;
