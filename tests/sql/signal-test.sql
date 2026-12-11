-- Executed against isolated PostgreSQL CI container, not production.
do $$ begin
 if has_function_privilege('anon','public.share_signal_v1(text,text,text,text,boolean,jsonb)','EXECUTE') or has_function_privilege('authenticated','public.share_signal_v1(text,text,text,text,boolean,jsonb)','EXECUTE') then raise exception 'public execution grant'; end if;
 if has_table_privilege('anon','share_private.signal_state','SELECT') or has_schema_privilege('authenticated','share_private','USAGE') then raise exception 'private access'; end if;
 if not (select relrowsecurity from pg_class where oid='share_private.signal_state'::regclass) then raise exception 'RLS not enabled'; end if;
end $$;
set role service_role;
do $$
declare h text:=repeat('a',64); v text:=repeat('b',64); c text:=repeat('c',64); o jsonb:=jsonb_build_object('type','offer','session',repeat('d',32),'sdp','v=0'); a jsonb:=jsonb_build_object('type','answer','session',repeat('d',32),'sdp','v=0'); r jsonb;
begin
 r:=public.share_signal_v1('create',null,c,h,false,o); if r->>'status'<>'401' then raise exception 'host auth'; end if;
 r:=public.share_signal_v1('create',null,c,h,true,o); if r->>'status'<>'201' then raise exception 'create'; end if;
 r:=public.share_signal_v1('create',null,c,h,true,o); if r->>'status'<>'409' then raise exception 'single room'; end if;
 r:=public.share_signal_v1('join',null,repeat('e',64),v); if r->>'status'<>'404' then raise exception 'wrong code'; end if;
 r:=public.share_signal_v1('join',null,c,v); if r->>'status'<>'200' or r->'offer' is distinct from o then raise exception 'join'; end if;
 r:=public.share_signal_v1('join',null,c,v); if r->>'status' not in ('404','409') then raise exception 'single use'; end if;
 r:=public.share_signal_v1('answer',h,null,null,false,a); if r->>'status'<>'403' then raise exception 'host answer'; end if;
 r:=public.share_signal_v1('answer',v,null,null,false,jsonb_set(a,'{session}','"wrong"')); if r->>'status'<>'400' then raise exception 'session binding'; end if;
 r:=public.share_signal_v1('answer',v,null,null,false,a); if r->>'status'<>'200' then raise exception 'answer'; end if;
 r:=public.share_signal_v1('poll',v); if r->'answer' is distinct from 'null'::jsonb then raise exception 'viewer answer leak'; end if;
 r:=public.share_signal_v1('poll',h); if r->'answer' is distinct from a then raise exception 'host poll'; end if;
 r:=public.share_signal_v1('close',repeat('f',64)); if r->>'status'<>'403' then raise exception 'unauthorized close'; end if;
 r:=public.share_signal_v1('close',h); if r->>'status'<>'200' then raise exception 'close'; end if;
 r:=public.share_signal_v1('poll',v); if r->>'status'<>'410' then raise exception 'revocation'; end if;
 r:=public.share_signal_v1('create',null,c,h,true,o); if r->>'status'<>'201' then raise exception 'create after close'; end if;
 update share_private.signal_state set negotiate_until=clock_timestamp()-interval '1 second' where id=1;
 r:=public.share_signal_v1('poll',h); if r->>'status'<>'410' then raise exception 'expiry'; end if;
 if exists(select 1 from share_private.signal_state where offer is not null or answer is not null or host_hash is not null) then raise exception 'expired data retained'; end if;
end $$;
reset role;
