/** Idempotent DDL so ratings extras work even if build-time migrate soft-skipped. */
export const RATING_EXTRAS_DDL = `
alter table ratings add column if not exists watched_at date;
alter table ratings add column if not exists rewatch_worth text;
alter table ratings add column if not exists emotion_tags text[] not null default '{}'::text[];
create index if not exists ratings_watched_at_idx on ratings (watched_at desc nulls last);
`;

const cache = globalThis as unknown as {
  ratingExtrasReady?: Promise<void>;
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
