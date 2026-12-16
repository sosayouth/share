-- DESIGN DRAFT ONLY. Do not apply to shared production without approval and role tests.
-- Single-room pilot. No access through public/anon/authenticated roles.
begin;
create schema share_web_private;
revoke all on schema share_web_private from public, anon, authenticated;
create table share_web_private.state (
 id smallint primary key check(id=1),
 payload jsonb not null default '{}'::jsonb check(jsonb_typeof(payload)='object')
);
alter table share_web_private.state enable row level security;
revoke all on share_web_private.state from public, anon, authenticated;
insert into share_web_private.state(id) values (1);
-- A new login must be provisioned separately with a strong server-only password.
create role share_web_executor nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
grant usage on schema share_web_private to share_web_executor;
grant select,update on share_web_private.state to share_web_executor;
create policy share_web_read on share_web_private.state for select to share_web_executor using(id=1);
create policy share_web_update on share_web_private.state for update to share_web_executor using(id=1) with check(id=1);
-- Owner-only cleanup, never callable by a public or web executor role.
create function share_web_private.expire_state() returns void
language sql security invoker set search_path=pg_catalog as $expiry$
 update share_web_private.state
 set payload=jsonb_set(payload,'{room}','null'::jsonb,true)
 where id=1 and jsonb_typeof(payload->'room')='object'
 and (coalesce((payload->'room'->>'expires')::bigint,0)<=floor(extract(epoch from clock_timestamp())*1000)::bigint
   or coalesce((payload->'room'->>'lease')::bigint,0)<=floor(extract(epoch from clock_timestamp())*1000)::bigint);
$expiry$;
revoke all on function share_web_private.expire_state() from public,anon,authenticated,share_web_executor;
commit;
