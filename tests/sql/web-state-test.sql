\set ON_ERROR_STOP on
do $$ begin
 if has_schema_privilege('anon','share_web_private','USAGE') or has_schema_privilege('authenticated','share_web_private','USAGE') then raise exception 'Public schema access'; end if;
 if has_table_privilege('anon','share_web_private.state','SELECT') or has_table_privilege('authenticated','share_web_private.state','SELECT') then raise exception 'Public state access'; end if;
 if has_table_privilege('share_web_executor','share_web_private.state','INSERT') or has_table_privilege('share_web_executor','share_web_private.state','DELETE') then raise exception 'Unexpected state rights'; end if;
end $$;
set role share_web_executor;
begin;
select payload from share_web_private.state where id=1 for update;
update share_web_private.state set payload='{"test":true}' where id=1;
do $$ begin if (select payload from share_web_private.state where id=1) <> '{"test":true}'::jsonb then raise exception 'State transaction failed'; end if; end $$;
rollback;
reset role;
select 'SHARE_WEB_SQL_SCOPE_PASS' as result;

do $$ begin
 if has_function_privilege('anon','share_web_private.expire_state()','EXECUTE') or has_function_privilege('authenticated','share_web_private.expire_state()','EXECUTE') or has_function_privilege('share_web_executor','share_web_private.expire_state()','EXECUTE') then raise exception 'Unexpected cleanup rights'; end if;
end $$;
update share_web_private.state set payload='{"calls":5,"room":{"expires":1,"lease":1,"slots":[{"offer":"synthetic"}]}}' where id=1;
select share_web_private.expire_state();
do $$ begin if (select payload from share_web_private.state where id=1) <> '{"calls":5,"room":null}'::jsonb then raise exception 'Expired SDP state retained'; end if; end $$;
update share_web_private.state set payload='{"room":{"expires":9999999999999,"lease":9999999999999}}' where id=1;
select share_web_private.expire_state();
do $$ begin if (select payload->'room' from share_web_private.state where id=1) = 'null'::jsonb then raise exception 'Live room removed'; end if; end $$;
select 'SHARE_WEB_EXPIRY_CLEANUP_PASS' as result;
