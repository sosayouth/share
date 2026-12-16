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
