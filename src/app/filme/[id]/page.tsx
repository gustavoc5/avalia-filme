import Link from "next/link";
import { notFound } from "next/navigation";
import { MovieActions } from "@/components/MovieActions";
import { sql } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { getServerSessionProfile } from "@/lib/server-session";
import { getMovie } from "@/lib/tmdb";
import { tmdbBackdropUrl, tmdbPosterUrl, yearFromDate } from "@/lib/tmdb-shared";
import type { CommentRow, RatingRow } from "@/lib/types";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function FilmePage({ params }: Props) {
  const session = await getServerSessionProfile();
  if (!session) {
    return (
      <main className="section">
        <p className="empty-state">Entre com seu PIN para ver este filme.</p>
      </main>
    );
  }

  const { id: raw } = await params;
  const id = Number(raw);
  if (!Number.isFinite(id) || id <= 0) notFound();

  const hdrs = await headers();
  const fwd = hdrs.get("x-forwarded-for");
  const ip = (fwd?.split(",")[0] || hdrs.get("x-real-ip") || "local").trim();
  const limited = await rateLimit(`filme-page:${ip}`, 30, 60_000);
  if (!limited.ok) {
    return (
      <main className="section">
        <p className="empty-state">
          Muitas consultas; espere um pouco e tente de novo.
        </p>
      </main>
    );
  }

  const [{ movie, sample }, ratings, comments] = await Promise.all([
    getMovie(id),
    sql<RatingRow>(
      `select * from ratings where tmdb_id = $1 order by updated_at desc`,
      [id],
    ),
    sql<CommentRow>(
      `select * from comments where tmdb_id = $1 order by created_at asc limit 100`,
      [id],
    ),
  ]);

  if (!movie) notFound();

  const poster = tmdbPosterUrl(movie.poster_path, "w500");
  const backdrop =
    tmdbBackdropUrl(movie.backdrop_path, "w1280") ||
    tmdbPosterUrl(movie.poster_path, "w780");
  const year = yearFromDate(movie.release_date);

  return (
    <main>
      <section className="movie-hero">
        <div
          className="movie-hero__bg"
          style={
            backdrop
              ? { backgroundImage: `url(${backdrop})` }
              : { background: "#1c1814" }
          }
          aria-hidden
        />
        <div className="movie-hero__veil" aria-hidden />
        <div className="movie-hero__inner">
          <div className="movie-hero__poster">
            {poster ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={poster} alt="" width={160} height={240} />
            ) : (
              <span className="poster-fallback">sem arte</span>
            )}
          </div>
          <div className="movie-hero__copy">
            <h1>{movie.title}</h1>
            <p>
              {year || "Ano —"}
              {movie.runtime ? ` · ${movie.runtime} min` : ""}
              {movie.genres.length
                ? ` · ${movie.genres.map((g) => g.name).join(", ")}`
                : ""}
            </p>
            {movie.tagline ? <p>{movie.tagline}</p> : null}
            <p className="movie-hero__overview">
              {movie.overview || "Sem sinopse."}
            </p>
            {sample ? (
              <span className="sample-banner">
                Modo amostra: catálogo local (sem TMDB_API_KEY)
              </span>
            ) : null}
          </div>
        </div>
      </section>

      <MovieActions
        tmdbId={movie.id}
        title={movie.title}
        posterPath={movie.poster_path}
        releaseYear={year}
        ratings={ratings.map((row) => ({
          ...row,
          rating: String(row.rating),
          created_at: String(row.created_at),
          updated_at: String(row.updated_at),
        }))}
        comments={comments.map((row) => ({
          ...row,
          created_at: String(row.created_at),
        }))}
      />

      <p className="section" style={{ paddingTop: 0 }}>
        <Link href="/buscar" className="btn-secondary">
          Buscar outro
        </Link>
      </p>
    </main>
  );
}
