-- Expand existing enum/check-backed difficulty columns without assuming the original
-- project used a particular enum name. The data seed is a separate migration because
-- PostgreSQL enum additions must commit before the new values can be used.
do $$
declare item record; rule record; value text;
begin
 for item in
  select c.table_name,c.udt_schema,c.udt_name,c.data_type
  from information_schema.columns c
  where c.table_schema='public' and c.column_name='difficulty'
    and c.table_name in ('questions','quiz_sessions','rooms')
 loop
  if item.data_type='USER-DEFINED' and exists (
    select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace
    where t.typname=item.udt_name and n.nspname=item.udt_schema and t.typtype='e'
  ) then
    foreach value in array array['hyper','ultra','chaotic'] loop
      execute format('alter type %I.%I add value if not exists %L',item.udt_schema,item.udt_name,value);
    end loop;
  else
    for rule in
      select conname from pg_constraint
      where conrelid=format('public.%I',item.table_name)::regclass
        and contype='c' and cardinality(conkey)=1
        and pg_get_constraintdef(oid) ~ 'difficulty'
        and pg_get_constraintdef(oid) ~ '''easy'''
        and pg_get_constraintdef(oid) ~ '''medium'''
        and pg_get_constraintdef(oid) ~ '''hard'''
    loop
      execute format('alter table public.%I drop constraint %I',item.table_name,rule.conname);
    end loop;
    execute format('alter table public.%I add constraint %I check (difficulty in (''easy'',''medium'',''hard'',''hyper'',''ultra'',''chaotic''))',item.table_name,item.table_name||'_difficulty_v6_check');
  end if;
 end loop;
end $$;
alter table public.rooms add column if not exists subject text not null default 'all'
  check(subject in ('all','anime','games','screen','pop'));
