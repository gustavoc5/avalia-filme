import Link from "next/link";
import { sql } from "@/lib/db";
import { formatRating, formatWhen } from "@/lib/format";
import { getServerSessionProfile } from "@/lib/server-session";
import { tmdbPosterUrl } from "@/lib/tmdb-shared";
import type { FilmGroupRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function FilmesPage() {
  const session = await getServerSessionProfile();
  const films = session
    ? await sql<FilmGroupRow>(
        `select
           tmdb_id,
           max(title) as title,
           max(poster_path) as poster_path,
           max(release_year) as release_year,
           count(*)::int as rating_count,
           avg(rating) as avg_rating,
           max(updated_at) as last_rated_at
         from ratings
         group by tmdb_id
         order by max(updated_at) desc`,
      )
    : [];

  return (
    <main className="section">
      <div className="section__head">
        <div>
          <h1>Filmes do grupo</h1>
          <p>Tudo que alguém do grupo já registrou</p>
        </div>
      </div>

      {!session ? (
        <p className="empty-state">Entre com seu PIN para ver os filmes.</p>
      ) : films.length === 0 ? (
        <p className="empty-state">
          Nenhum filme ainda.{" "}
          <Link href="/buscar">Comece buscando um título</Link>.
        </p>
      ) : (
        <ul className="film-list">
          {films.map((film) => {
            const poster = tmdbPosterUrl(film.poster_path, "w342");
            return (
              <li key={film.tmdb_id} className="film-row">
                <Link
                  href={`/filme/${film.tmdb_id}`}
                  className="film-row__poster"
                >
                  {poster ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={poster} alt="" width={64} height={96} />
                  ) : (
                    <span className="poster-fallback">sem arte</span>
                  )}
                </Link>
                <div className="film-row__body">
                  <Link href={`/filme/${film.tmdb_id}`}>
                    <strong>{film.title}</strong>
                  </Link>
                  <span>
                    {film.release_year || "Ano —"} · {film.rating_count}{" "}
                    {Number(film.rating_count) === 1 ? "nota" : "notas"} ·{" "}
                    {formatWhen(film.last_rated_at)}
                  </span>
                </div>
                <div className="film-row__score">
                  {formatRating(film.avg_rating)}★
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
