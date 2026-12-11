alter table ratings
  add column if not exists watched_with text[] not null default '{}'::text[];

create index if not exists ratings_watched_with_gin_idx
  on ratings using gin (watched_with);

-- Filmes já avaliados por mais de uma pessoa: marca o resto do grupo como "viu com".
update ratings r
set watched_with = sub.companions
from (
  select
    r2.id,
    coalesce(
      (
        select array_agg(distinct o.user_sub order by o.user_sub)
        from ratings o
        where o.tmdb_id = r2.tmdb_id
          and o.user_sub <> r2.user_sub
      ),
      '{}'::text[]
    ) as companions
  from ratings r2
) sub
where r.id = sub.id
  and cardinality(sub.companions) > 0
  and cardinality(r.watched_with) = 0;
