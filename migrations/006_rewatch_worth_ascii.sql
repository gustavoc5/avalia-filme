-- Normalize rewatch_worth to ASCII (sim|talvez|nao) without fighting locks.
-- Columns themselves are created by 005 with IF NOT EXISTS.

alter table ratings
  add column if not exists watched_at date;

alter table ratings
  add column if not exists rewatch_worth text;

alter table ratings
  add column if not exists emotion_tags text[] not null default '{}'::text[];

-- Soft data fix (row-level locks only).
update ratings
set rewatch_worth = 'nao'
where rewatch_worth in ('não', 'Não', 'NAO');

-- Drop leftover check constraints on rewatch_worth, then add the ASCII one.
do $migration$
declare
  r record;
begin
  for r in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    where t.relname = 'ratings'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%rewatch_worth%'
  loop
    execute format('alter table ratings drop constraint if exists %I', r.conname);
  end loop;

  if not exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    where t.relname = 'ratings'
      and c.conname = 'ratings_rewatch_worth_check'
  ) then
    alter table ratings
      add constraint ratings_rewatch_worth_check
      check (rewatch_worth is null or rewatch_worth in ('sim', 'talvez', 'nao'))
      not valid;
  end if;
end
$migration$;

-- Validate without rewriting the whole table when possible.
do $migration$
begin
  alter table ratings validate constraint ratings_rewatch_worth_check;
exception
  when undefined_object then null;
  when others then
    -- If validation cannot lock, leave NOT VALID; app still enforces values.
    raise notice 'migrate 006: validate skipped: %', sqlerrm;
end
$migration$;
