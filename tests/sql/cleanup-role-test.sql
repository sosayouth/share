begin;
do $test$ begin
 if not has_function_privilege('share_signal_executor','public.share_signal_v1(text,text,text,text,boolean,jsonb)','EXECUTE') then raise exception 'executor RPC denied'; end if;
 if has_function_privilege('anon','public.share_signal_v1(text,text,text,text,boolean,jsonb)','EXECUTE') or has_function_privilege('authenticated','public.share_signal_v1(text,text,text,text,boolean,jsonb)','EXECUTE') then raise exception 'unauthorized RPC'; end if;
 if has_function_privilege('share_signal_executor','share_private.expire_signal()','EXECUTE') then raise exception 'executor cleanup permission'; end if;
 if exists(select 1 from pg_roles where rolname='share_signal_executor' and (rolcanlogin or rolsuper or rolbypassrls or rolcreaterole)) then raise exception 'excessive role privileges'; end if;
end $test$;
update share_private.signal_state set room_code_hash=repeat('a',64),host_hash=repeat('b',64),viewer_hash=repeat('c',64),offer='{"test":true}',answer=null,expires_at=clock_timestamp()+interval '10 minutes',negotiate_until=clock_timestamp()+interval '5 minutes' where id=1;
do $check$ begin
 if share_private.expire_signal()<>0 then raise exception 'active room incorrectly expired'; end if;
 update share_private.signal_state set negotiate_until=clock_timestamp()-interval '1 second' where id=1;
 if share_private.expire_signal()<>1 then raise exception 'negotiation cleanup failed'; end if;
 if exists(select 1 from share_private.signal_state where host_hash is not null or viewer_hash is not null or offer is not null or answer is not null or room_code_hash is not null) then raise exception 'stale signals retained'; end if;
 if share_private.expire_signal()<>0 then raise exception 'cleanup not idempotent'; end if;
 update share_private.signal_state set host_hash=repeat('b',64),offer='{"test":true}',answer='{"test":true}',expires_at=clock_timestamp()-interval '1 second',negotiate_until=clock_timestamp()-interval '5 minutes' where id=1;
 if share_private.expire_signal()<>1 then raise exception 'expired active room cleanup failed'; end if;
end $check$;
rollback;
