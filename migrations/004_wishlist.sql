create table if not exists wishlist (
  id bigserial primary key,
  profile_id text not null,
  tmdb_id integer not null,
  title text not null,
  poster_path text,
  created_at timestamptz not null default now(),
  unique (profile_id, tmdb_id)
);

create index if not exists wishlist_created_at_idx on wishlist (created_at desc);
create index if not exists wishlist_profile_id_idx on wishlist (profile_id);
create index if not exists wishlist_tmdb_id_idx on wishlist (tmdb_id);
