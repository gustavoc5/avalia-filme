import Link from "next/link";
import { Feed } from "@/components/Feed";
import { sql } from "@/lib/db";
import { serializeFeedRow } from "@/lib/feed";
import type { RatingRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const ratings = await sql<RatingRow>(
    `select * from ratings order by created_at desc limit 80`,
  );
  const rows = ratings.map(serializeFeedRow);

  return (
    <main>
      <section className="hero" aria-label="Movie Box">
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

      <Feed rows={rows} />
    </main>
  );
}
