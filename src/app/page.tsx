import Link from "next/link";
import { Feed } from "@/components/Feed";
import { sql } from "@/lib/db";
import { serializeFeedRow } from "@/lib/feed";
import type { RatingLikeRow, RatingRow } from "@/lib/types";

export default async function HomePage() {
  const [ratings, taggedRatings, ratedPairs] = await Promise.all([
    sql<RatingRow>(
      `select * from ratings order by created_at desc limit 80`,
    ),
    sql<RatingRow>(
      `select * from ratings
       where cardinality(watched_with) > 0
       order by created_at desc
       limit 300`,
    ).catch(() => [] as RatingRow[]),
    sql<{ user_sub: string; tmdb_id: number }>(
      `select user_sub, tmdb_id from ratings`,
    ).catch(() => [] as { user_sub: string; tmdb_id: number }[]),
  ]);
  const rows = ratings.map(serializeFeedRow);
  const taggedRows = taggedRatings.map(serializeFeedRow);
  const ratingIds = ratings.map((r) => r.id);

  let likes: RatingLikeRow[] = [];
  if (ratingIds.length > 0) {
    try {
      likes = await sql<RatingLikeRow>(
        `select * from rating_likes
         where rating_id = any($1::bigint[])
         order by created_at asc`,
        [ratingIds],
      );
    } catch {
      likes = [];
    }
  }

  return (
    <main>
      <section className="hero" aria-label="Movie Box">
        <div className="hero__media" aria-hidden>
          <img
            className="hero__photo"
            src="/assets/feed-hero-desktop.jpg"
            alt=""
            width={1333}
            height={750}
            decoding="async"
            fetchPriority="high"
          />
        </div>
        <div className="hero__backdrop" aria-hidden />
        <div className="hero__veil" aria-hidden />
        <div className="hero__content">
          <h1 className="hero__brand">Movie Box</h1>
          <p className="hero__lead">
            Notas curtas do grupo: busque, avalie, compare.
          </p>
          <div className="hero__actions">
            <Link href="/buscar" className="btn-primary">
              Buscar filme
            </Link>
            <Link href="/filmes" className="btn-secondary">
              Ver filmes do grupo
            </Link>
          </div>
        </div>
      </section>

      <Feed
        rows={rows}
        taggedRows={taggedRows}
        ratedPairs={ratedPairs}
        likes={likes.map((row) => ({
          ...row,
          created_at: String(row.created_at),
        }))}
      />
    </main>
  );
}
