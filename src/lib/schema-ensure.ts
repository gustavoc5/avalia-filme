/** Idempotent DDL so ratings extras work even if build-time migrate soft-skipped. */
export const RATING_EXTRAS_DDL = `
alter table ratings add column if not exists watched_at date;
alter table ratings add column if not exists watched_precision text;
alter table ratings add column if not exists rewatch_worth text;
alter table ratings add column if not exists emotion_tags text[] not null default '{}'::text[];
create index if not exists ratings_watched_at_idx on ratings (watched_at desc nulls last);
`;

export const RATING_LIKES_DDL = `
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
`;

const cache = globalThis as unknown as {
  ratingExtrasReady?: Promise<void>;
  ratingLikesReady?: Promise<void>;
};

type Queryable = {
  query: (text: string) => Promise<unknown>;
};

export async function ensureRatingExtrasSchema(db: Queryable): Promise<void> {
  cache.ratingExtrasReady ??= (async () => {
    await db.query(RATING_EXTRAS_DDL);
  })().catch((error: unknown) => {
    cache.ratingExtrasReady = undefined;
    throw error;
  });
  await cache.ratingExtrasReady;
}

export async function ensureRatingLikesSchema(db: Queryable): Promise<void> {
  cache.ratingLikesReady ??= (async () => {
    await db.query(RATING_LIKES_DDL);
  })().catch((error: unknown) => {
    cache.ratingLikesReady = undefined;
    throw error;
  });
  await cache.ratingLikesReady;
}
