alter table ratings
  add column if not exists watched_precision text;

do $migration$
begin
  alter table ratings
    add constraint ratings_watched_precision_check
    check (
      watched_precision is null
      or watched_precision in ('day', 'month', 'year')
    );
exception
  when duplicate_object then null;
end
$migration$;

-- Existing full dates keep day precision for display/edit continuity.
update ratings
set watched_precision = 'day'
where watched_at is not null and watched_precision is null;
