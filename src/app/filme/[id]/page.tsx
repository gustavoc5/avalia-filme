import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { CommentForm } from "@/components/CommentForm";
import { RateForm } from "@/components/RateForm";
import { getIdentity } from "../../../../cursor/identity";
import { sql } from "@/lib/db";
import { formatWhen, starsLabel } from "@/lib/format";
import { getMovie } from "@/lib/tmdb";
import { tmdbBackdropUrl, tmdbPosterUrl, yearFromDate } from "@/lib/tmdb-shared";
import type { CommentRow, RatingRow } from "@/lib/types";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function FilmePage({ params }: Props) {
  const { id: raw } = await params;
  const id = Number(raw);
  if (!Number.isFinite(id) || id <= 0) notFound();

  const [{ movie, sample }, ratings, comments, identity] = await Promise.all([
    getMovie(id),
    sql<RatingRow>(
      `select * from ratings where tmdb_id = $1 order by updated_at desc`,
      [id],
    ),
    sql<CommentRow>(
      `select * from comments where tmdb_id = $1 order by created_at asc limit 100`,
      [id],
    ),
    getIdentity(await headers()),
  ]);

  if (!movie) notFound();

  const viewerSub = identity.verified ? identity.sub : "";
  const mine = ratings.find((r) => r.user_sub === viewerSub);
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
              <span className="sample-banner">Dados de exemplo (catálogo local)</span>
            ) : null}
          </div>
        </div>
      </section>

      <div className="movie-grid">
        <div className="panel-block">
          {identity.verified && identity.kind === "person" ? (
            <RateForm
              tmdbId={movie.id}
              title={movie.title}
              posterPath={movie.poster_path}
              releaseYear={year}
              initialRating={mine ? Number(mine.rating) : 3}
              initialSummary={mine?.summary ?? ""}
            />
          ) : (
            <p className="muted">Entre com Cursor para registrar uma nota.</p>
          )}

          <h2 style={{ marginTop: "2rem" }}>Notas do grupo</h2>
          {ratings.length === 0 ? (
            <p className="empty-state">Nenhuma nota ainda neste filme.</p>
          ) : (
            <ul className="group-ratings">
              {ratings.map((row) => (
                <li key={row.id}>
                  <div className="group-ratings__top">
                    <strong>{row.user_name}</strong>
                    <span>{starsLabel(row.rating)}</span>
                  </div>
                  {row.summary ? <p>{row.summary}</p> : null}
                  <p className="muted">{formatWhen(row.updated_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel-block">
          <h2>Comentários</h2>
          {comments.length === 0 ? (
            <p className="empty-state">Seja o primeiro a comentar.</p>
          ) : (
            <ul className="comment-list">
              {comments.map((row) => (
                <li key={row.id}>
                  <div className="comment-list__top">
                    <strong>{row.user_name}</strong>
                    <span className="muted" style={{ color: "var(--muted)", fontFamily: "inherit" }}>
                      {formatWhen(row.created_at)}
                    </span>
                  </div>
                  <p>{row.body}</p>
                </li>
              ))}
            </ul>
          )}
          {identity.verified && identity.kind === "person" ? (
            <CommentForm tmdbId={movie.id} />
          ) : null}
          <p style={{ marginTop: "1.5rem" }}>
            <Link href="/buscar" className="btn-secondary">
              Buscar outro
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
