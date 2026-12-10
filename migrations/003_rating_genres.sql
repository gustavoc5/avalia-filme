alter table ratings
  add column if not exists genres jsonb not null default '[]'::jsonb;
