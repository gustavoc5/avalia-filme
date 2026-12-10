alter table ratings
  add column if not exists watched_at date,
  add column if not exists rewatch_worth text
    check (rewatch_worth is null or rewatch_worth in ('sim', 'talvez', 'não')),
  add column if not exists emotion_tags text[] not null default '{}';

create index if not exists ratings_watched_at_idx on ratings (watched_at desc nulls last);
