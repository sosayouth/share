-- Approved shared-project installation: only new SHARE objects.
begin;
create schema share_private;
revoke all on schema share_private from public, anon, authenticated;
grant usage on schema share_private to service_role;
create table share_private.signal_state (
 id integer primary key check (id=1),
 room_code_hash text, host_hash text, viewer_hash text,
 offer jsonb, answer jsonb, expires_at timestamptz, negotiate_until timestamptz,
 day_bucket date, day_count integer not null default 0,
 minute_bucket timestamptz, minute_count integer not null default 0
);
alter table share_private.signal_state enable row level security;
revoke all on share_private.signal_state from public, anon, authenticated;
grant select, update on share_private.signal_state to service_role;
insert into share_private.signal_state(id) values(1);

-- Only service_role can execute. SECURITY INVOKER; fixed search_path.
create function public.share_signal_v1(
 p_op text, p_actor_hash text default null, p_code_hash text default null,
 p_new_hash text default null, p_host_allowed boolean default false,
 p_message jsonb default null
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
 s share_private.signal_state%rowtype;
 t timestamptz;
 d date;
 m timestamptz;
 is_host boolean;
 is_viewer boolean;
begin
 select * into strict s from share_private.signal_state where id=1 for update;
 t:=clock_timestamp(); d:=(t at time zone 'UTC')::date; m:=date_trunc('minute',t);
 -- Expire before processing every request. This is not an autonomous deletion job.
 if s.expires_at<=t or (s.answer is null and s.negotiate_until<=t) then
  update share_private.signal_state set room_code_hash=null,host_hash=null,viewer_hash=null,offer=null,answer=null,expires_at=null,negotiate_until=null where id=1 returning * into s;
 end if;
 if s.day_bucket is distinct from d then s.day_count:=0; end if;
 if s.minute_bucket is distinct from m then s.minute_count:=0; end if;
 s.day_count:=least(s.day_count+1,5001); s.minute_count:=least(s.minute_count+1,121);
 update share_private.signal_state set day_bucket=d,day_count=s.day_count,minute_bucket=m,minute_count=s.minute_count where id=1;
 if s.day_count>5000 or s.minute_count>120 then return jsonb_build_object('status',429,'error','시험 요청 한도 초과'); end if;

 if p_op='create' then
  if p_host_allowed is distinct from true then return jsonb_build_object('status',401,'error','발표자 인증 실패'); end if;
  if s.host_hash is not null then return jsonb_build_object('status',409,'error','공유방 운영 중'); end if;
  if coalesce(p_new_hash,'') !~ '^[0-9a-f]{64}$' or coalesce(p_code_hash,'') !~ '^[0-9a-f]{64}$'
   or jsonb_typeof(p_message) is distinct from 'object' or octet_length(p_message::text)>96000
   or coalesce(p_message->>'type','')<>'offer' or coalesce(p_message->>'session','') !~ '^[0-9a-f]{32}$'
   or coalesce(p_message->>'sdp','') !~ '^v=0' then return jsonb_build_object('status',400,'error','제안문 오류'); end if;
  update share_private.signal_state set room_code_hash=p_code_hash,host_hash=p_new_hash,viewer_hash=null,offer=p_message,answer=null,expires_at=t+interval '15 minutes',negotiate_until=t+interval '5 minutes' where id=1 returning * into s;
  return jsonb_build_object('status',201,'expires',s.expires_at,'mediaRelay',false);
 end if;
 if s.host_hash is null then return jsonb_build_object('status',410,'error','공유방 종료 또는 만료'); end if;
 if p_op='join' then
  if p_code_hash is distinct from s.room_code_hash or p_code_hash is null then return jsonb_build_object('status',404,'error','참여코드 오류'); end if;
  if s.viewer_hash is not null or s.negotiate_until<=t then return jsonb_build_object('status',409,'error','정원 초과 또는 협상 종료'); end if;
  if coalesce(p_new_hash,'') !~ '^[0-9a-f]{64}$' then return jsonb_build_object('status',400,'error','수신 토큰 오류'); end if;
  update share_private.signal_state set viewer_hash=p_new_hash,room_code_hash=null where id=1;
  return jsonb_build_object('status',200,'offer',s.offer,'expires',s.expires_at,'mediaRelay',false);
 end if;
 is_host:=p_actor_hash is not null and p_actor_hash=s.host_hash;
 is_viewer:=p_actor_hash is not null and s.viewer_hash is not null and p_actor_hash=s.viewer_hash;
 if not coalesce(is_host,false) and not coalesce(is_viewer,false) then return jsonb_build_object('status',403,'error','권한 없음'); end if;
 if p_op='answer' then
  if not coalesce(is_viewer,false) then return jsonb_build_object('status',403,'error','수신자만 응답 가능'); end if;
  if s.answer is not null or s.negotiate_until<=t then return jsonb_build_object('status',409,'error','응답 이미 등록 또는 만료'); end if;
  if jsonb_typeof(p_message) is distinct from 'object' or octet_length(p_message::text)>96000
   or coalesce(p_message->>'type','')<>'answer' or coalesce(p_message->>'session','')<>s.offer->>'session'
   or coalesce(p_message->>'sdp','') !~ '^v=0' then return jsonb_build_object('status',400,'error','응답문 오류'); end if;
  update share_private.signal_state set answer=p_message where id=1;
  return jsonb_build_object('status',200,'mediaRelay',false);
 elsif p_op='poll' then
  return jsonb_build_object('status',200,'role',case when is_host then 'host' else 'viewer' end,'joined',s.viewer_hash is not null,'answer',case when is_host then s.answer else null end,'expires',s.expires_at,'mediaRelay',false);
 elsif p_op='close' then
  update share_private.signal_state set room_code_hash=null,host_hash=null,viewer_hash=null,offer=null,answer=null,expires_at=null,negotiate_until=null where id=1;
  return jsonb_build_object('status',200,'closed',true,'mediaRelay',false);
 end if;
 return jsonb_build_object('status',400,'error','지원하지 않는 요청');
end;
$$;
revoke all on function public.share_signal_v1(text,text,text,text,boolean,jsonb) from public,anon,authenticated;
grant execute on function public.share_signal_v1(text,text,text,text,boolean,jsonb) to service_role;
do $$ begin
 if has_schema_privilege('anon','share_private','USAGE') or has_schema_privilege('authenticated','share_private','USAGE') or has_table_privilege('anon','share_private.signal_state','SELECT') or has_table_privilege('authenticated','share_private.signal_state','SELECT') or has_function_privilege('anon','public.share_signal_v1(text,text,text,text,boolean,jsonb)','EXECUTE') or has_function_privilege('authenticated','public.share_signal_v1(text,text,text,text,boolean,jsonb)','EXECUTE') then raise exception 'SHARE privilege isolation failed'; end if;
end $$;
commit;
