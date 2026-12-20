-- Additive only, not for application until release review and R10 rollback plan.
-- No credentials or PIN values in version control.
begin;
create table if not exists share_web_private.r11_state (
 id smallint primary key check (id=1),
 payload jsonb not null check (jsonb_typeof(payload)='object')
);
insert into share_web_private.r11_state values (1,'{}') on conflict (id) do nothing;
create table if not exists share_web_private.r11_presenter_auth (
 organization text primary key check (organization in ('foundation','women','bucheon','sanullim','sosa','goriul')),
 salt text not null check (salt ~ '^[a-f0-9]{64}$'),
 verifier text not null check (verifier ~ '^[a-f0-9]{64}$')
);
alter table share_web_private.r11_state enable row level security;
alter table share_web_private.r11_presenter_auth enable row level security;
revoke all on share_web_private.r11_state,share_web_private.r11_presenter_auth from public,anon,authenticated;
grant select,update on share_web_private.r11_state to share_web_executor;
grant select on share_web_private.r11_presenter_auth to share_web_executor;
create policy r11_executor_read_state on share_web_private.r11_state for select to share_web_executor using (id=1);
create policy r11_executor_update_state on share_web_private.r11_state for update to share_web_executor using (id=1) with check (id=1);
create policy r11_executor_read_auth on share_web_private.r11_presenter_auth for select to share_web_executor using (true);
commit;
