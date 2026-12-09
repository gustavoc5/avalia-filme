import Link from "next/link";
import { sql } from "@/lib/db";
import { formatWhen, starsLabel } from "@/lib/format";
import { getServerSessionProfile } from "@/lib/server-session";
import { tmdbPosterUrl } from "@/lib/tmdb-shared";
import type { RatingRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getServerSessionProfile();
  const ratings = session
    ? await sql<RatingRow>(
        `select * from ratings order by created_at desc limit 40`,
      )
    : [];

  return (
    <main>
      <section className="hero" aria-label="Movie Box">
        <div className="hero__backdrop" aria-hidden />
        <div className="hero__veil" aria-hidden />
        <div className="hero__content">
          <h1 className="hero__brand">Movie Box</h1>
          <p className="hero__lead">
            O diário curto do grupo: busque um filme, dê sua nota e veja o que
            os amigos acharam.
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

      <section className="section">
        <div className="section__head">
          <div>
            <h2>Feed recente</h2>
            <p>Últimas notas do grupo</p>
          </div>
        </div>

        {!session ? (
          <p className="empty-state">Entre com seu PIN para ver o feed.</p>
        ) : ratings.length === 0 ? (
          <p className="empty-state">
            Ainda não há notas.{" "}
            <Link href="/buscar">Busque um filme</Link> e registre a primeira.
          </p>
        ) : (
          <ul className="feed-list">
            {ratings.map((row) => {
              const poster = tmdbPosterUrl(row.poster_path, "w342");
              return (
                <li key={row.id} className="feed-item">
                  <Link
                    href={`/filme/${row.tmdb_id}`}
                    className="feed-item__poster"
                  >
                    {poster ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={poster} alt="" width={64} height={96} />
                    ) : (
                      <span className="poster-fallback">sem arte</span>
                    )}
                  </Link>
                  <div className="feed-item__body">
                    <Link href={`/filme/${row.tmdb_id}`}>
                      <strong>{row.title}</strong>
                    </Link>
                    <span>
                      {row.user_name}
                      {row.release_year ? ` · ${row.release_year}` : ""} ·{" "}
                      {formatWhen(row.created_at)}
                    </span>
                    {row.summary ? <span>{row.summary}</span> : null}
                  </div>
                  <div className="feed-item__score">
                    {starsLabel(row.rating)}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
