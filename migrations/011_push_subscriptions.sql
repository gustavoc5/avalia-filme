create table if not exists push_subscriptions (
  id bigserial primary key,
  profile_id text not null,
  endpoint text not null,
  keys jsonb not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (endpoint)
);

create index if not exists push_subscriptions_profile_id_idx
  on push_subscriptions (profile_id);
