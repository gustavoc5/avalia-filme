import Link from "next/link";
import { Feed } from "@/components/Feed";
import { sql } from "@/lib/db";
import { serializeFeedRow } from "@/lib/feed";
import type { RatingLikeRow, RatingRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const ratings = await sql<RatingRow>(
    `select * from ratings order by created_at desc limit 80`,
  );
  const rows = ratings.map(serializeFeedRow);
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
          <picture>
            <source
              media="(min-width: 768px)"
              srcSet="/assets/feed-hero-desktop.jpg"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="hero__photo"
              src="/assets/feed-hero-mobile.jpg"
              alt=""
              width={1333}
              height={750}
              decoding="async"
              fetchPriority="high"
            />
          </picture>
        </div>
        <div className="hero__backdrop" aria-hidden />
        <div className="hero__veil" aria-hidden />
        <div className="hero__content">
          <h1 className="hero__brand">Movie Box</h1>
          <p className="hero__lead">
            Notas curtas do grupo — busque, avalie, compare.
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
        likes={likes.map((row) => ({
          ...row,
          created_at: String(row.created_at),
        }))}
      />
    </main>
  );
}
