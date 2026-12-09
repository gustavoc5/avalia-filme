create table if not exists ratings (
  id bigserial primary key,
  user_sub text not null,
  user_name text not null,
  tmdb_id integer not null,
  title text not null,
  poster_path text,
  release_year text,
  rating numeric(2, 1) not null check (rating >= 0.5 and rating <= 5),
  summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_sub, tmdb_id)
);

create index if not exists ratings_created_at_idx on ratings (created_at desc);
create index if not exists ratings_tmdb_id_idx on ratings (tmdb_id);

create table if not exists comments (
  id bigserial primary key,
  user_sub text not null,
  user_name text not null,
  tmdb_id integer not null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists comments_tmdb_id_idx on comments (tmdb_id, created_at desc);
