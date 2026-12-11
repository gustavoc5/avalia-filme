/** Idempotent DDL so runtime works even if build-time migrate soft-skipped. */

export const RATING_EXTRAS_DDL = `
alter table ratings add column if not exists genres jsonb not null default '[]'::jsonb;
alter table ratings add column if not exists watched_at date;
alter table ratings add column if not exists watched_precision text;
alter table ratings add column if not exists rewatch_worth text;
alter table ratings add column if not exists emotion_tags text[] not null default '{}'::text[];
create index if not exists ratings_watched_at_idx on ratings (watched_at desc nulls last);
`;

export const RATING_PRECISION_DDL = `
do $heal$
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
$heal$;

update ratings
set watched_precision = 'day'
where watched_at is not null and watched_precision is null;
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

export const WISHLIST_DDL = `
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
`;

const cache = globalThis as unknown as {
  ratingExtrasReady?: Promise<void>;
  ratingPrecisionReady?: Promise<void>;
  ratingLikesReady?: Promise<void>;
  wishlistReady?: Promise<void>;
};

type Queryable = {
  query: (text: string) => Promise<unknown>;
};

async function once(
  key: keyof typeof cache,
  run: () => Promise<void>,
): Promise<void> {
  const pending = cache[key] as Promise<void> | undefined;
  if (pending) {
    await pending;
    return;
  }
  const next = run().catch((error: unknown) => {
    cache[key] = undefined;
    throw error;
  });
  cache[key] = next;
  await next;
}

export async function ensureRatingExtrasSchema(db: Queryable): Promise<void> {
  await once("ratingExtrasReady", async () => {
    await db.query(RATING_EXTRAS_DDL);
  });
}

export async function ensureRatingPrecisionSchema(
  db: Queryable,
): Promise<void> {
  await once("ratingPrecisionReady", async () => {
    await db.query(RATING_PRECISION_DDL);
  });
}

export async function ensureRatingLikesSchema(db: Queryable): Promise<void> {
  await once("ratingLikesReady", async () => {
    await db.query(RATING_LIKES_DDL);
  });
}

export async function ensureWishlistSchema(db: Queryable): Promise<void> {
  await once("wishlistReady", async () => {
    await db.query(WISHLIST_DDL);
  });
}

/** Run all idempotent heals for a Neon/pg pool. */
export async function ensureRuntimeSchema(db: Queryable): Promise<void> {
  await ensureRatingExtrasSchema(db);
  await ensureRatingPrecisionSchema(db);
  await ensureRatingLikesSchema(db);
  await ensureWishlistSchema(db);
}
