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

export const WATCHED_WITH_DDL = `
alter table ratings
  add column if not exists watched_with text[] not null default '{}'::text[];
create index if not exists ratings_watched_with_gin_idx
  on ratings using gin (watched_with);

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
`;

export const EMOTION_EMOJI_DDL = `
update ratings
set emotion_tags = array(
  select case t
    when 'hilário' then 'hilário 🤪'
    when 'tenso' then 'tenso 😰'
    when 'previsível' then 'previsível 🫩'
    when 'obra-prima' then 'obra-prima 🤌'
    when 'meia-boca' then 'meia-boca 🫥'
    when 'vale a pena' then 'vale a pena 🙃'
    when 'choraminguei' then 'choraminguei 😭'
    when 'surreal' then 'surreal 🤯'
    when 'irritante' then 'irritante 😠'
    when 'viciante' then 'viciante 🫙'
    else t
  end
  from unnest(emotion_tags) as t
)
where emotion_tags && array[
  'hilário',
  'tenso',
  'previsível',
  'obra-prima',
  'meia-boca',
  'vale a pena',
  'choraminguei',
  'surreal',
  'irritante',
  'viciante'
]::text[];
`;

export const PUSH_SUBSCRIPTIONS_DDL = `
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
`;

const cache = globalThis as unknown as {
  ratingExtrasReady?: Promise<void>;
  ratingPrecisionReady?: Promise<void>;
  ratingLikesReady?: Promise<void>;
  wishlistReady?: Promise<void>;
  watchedWithReady?: Promise<void>;
  emotionEmojiReady?: Promise<void>;
  pushSubscriptionsReady?: Promise<void>;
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

export async function ensureWatchedWithSchema(db: Queryable): Promise<void> {
  await once("watchedWithReady", async () => {
    await db.query(WATCHED_WITH_DDL);
  });
}

export async function ensureEmotionEmojiSchema(db: Queryable): Promise<void> {
  await once("emotionEmojiReady", async () => {
    await db.query(EMOTION_EMOJI_DDL);
  });
}

export async function ensurePushSubscriptionsSchema(
  db: Queryable,
): Promise<void> {
  await once("pushSubscriptionsReady", async () => {
    await db.query(PUSH_SUBSCRIPTIONS_DDL);
  });
}

/** Run all idempotent heals for a Neon/pg pool. */
export async function ensureRuntimeSchema(db: Queryable): Promise<void> {
  await ensureRatingExtrasSchema(db);
  await ensureRatingPrecisionSchema(db);
  await ensureRatingLikesSchema(db);
  await ensureWishlistSchema(db);
  await ensureWatchedWithSchema(db);
  await ensureEmotionEmojiSchema(db);
  await ensurePushSubscriptionsSchema(db);
}
