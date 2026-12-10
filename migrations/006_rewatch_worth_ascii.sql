-- Ensure columns exist (no-op if 005 already applied) and standardize
-- rewatch_worth to ASCII values: sim | talvez | nao.

alter table ratings
  add column if not exists watched_at date;

alter table ratings
  add column if not exists rewatch_worth text;

alter table ratings
  add column if not exists emotion_tags text[] not null default '{}'::text[];

alter table ratings drop constraint if exists ratings_rewatch_worth_check;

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
    execute format('alter table ratings drop constraint %I', r.conname);
  end loop;
end
$migration$;

update ratings
set rewatch_worth = 'nao'
where rewatch_worth in ('não', 'Não', 'NAO');

alter table ratings
  add constraint ratings_rewatch_worth_check
  check (rewatch_worth is null or rewatch_worth in ('sim', 'talvez', 'nao'));
