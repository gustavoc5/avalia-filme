alter table ratings
  add column if not exists watched_at date;

alter table ratings
  add column if not exists rewatch_worth text;

alter table ratings
  add column if not exists emotion_tags text[] not null default '{}'::text[];

do $migration$
begin
  alter table ratings
    add constraint ratings_rewatch_worth_check
    check (rewatch_worth is null or rewatch_worth in ('sim', 'talvez', 'nao'));
exception
  when duplicate_object then null;
end
$migration$;

create index if not exists ratings_watched_at_idx on ratings (watched_at desc nulls last);
