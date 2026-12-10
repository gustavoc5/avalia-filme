create table if not exists rating_likes (
  id bigserial primary key,
  rating_id bigint not null references ratings (id) on delete cascade,
  profile_id text not null,
  reaction text not null default 'curti',
  created_at timestamptz not null default now(),
  unique (rating_id, profile_id)
);

create index if not exists rating_likes_rating_id_idx on rating_likes (rating_id);
create index if not exists rating_likes_profile_id_idx on rating_likes (profile_id);
create index if not exists rating_likes_created_at_idx on rating_likes (created_at desc);
