import Link from "next/link";
import { notFound } from "next/navigation";
import { MovieActions } from "@/components/MovieActions";
import { MovieOverview } from "@/components/MovieOverview";
import { TmdbScoreBadge } from "@/components/TmdbScoreBadge";
import { sql } from "@/lib/db";
import { getMovie } from "@/lib/tmdb";
import { tmdbBackdropUrl, tmdbPosterUrl, yearFromDate } from "@/lib/tmdb-shared";
import {
  serializeWatchedAt,
  serializeWatchedPrecision,
} from "@/lib/emotions";
import type { CommentRow, RatingRow, WishlistRow } from "@/lib/types";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function FilmePage({ params }: Props) {
  const { id: raw } = await params;
  const id = Number(raw);
  if (!Number.isFinite(id) || id <= 0) notFound();

  const [{ movie }, ratings, comments, wishlist] = await Promise.all([
    getMovie(id),
    sql<RatingRow>(
      `select * from ratings where tmdb_id = $1 order by updated_at desc`,
      [id],
    ),
    sql<CommentRow>(
      `select * from comments where tmdb_id = $1 order by created_at asc limit 100`,
      [id],
    ),
    sql<WishlistRow>(
      `select * from wishlist where tmdb_id = $1 order by created_at asc`,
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
            <TmdbScoreBadge score={movie.vote_average} size="md" />
          </div>
          <div className="movie-hero__copy">
            <h1>{movie.title}</h1>
            <p>
              {year || "Sem ano"}
              {movie.runtime ? ` · ${movie.runtime} min` : ""}
              {movie.genres.length
                ? ` · ${movie.genres.map((g) => g.name).join(", ")}`
                : ""}
            </p>
            {movie.tagline ? <p>{movie.tagline}</p> : null}
            <MovieOverview text={movie.overview || ""} />
          </div>
        </div>
      </section>

      <MovieActions
        tmdbId={movie.id}
        title={movie.title}
        posterPath={movie.poster_path}
        releaseYear={year}
        genres={movie.genres.map((g) => ({ id: g.id, name: g.name }))}
        ratings={ratings.map((row) => ({
          ...row,
          rating: String(row.rating),
          watched_at: serializeWatchedAt(row.watched_at),
          watched_precision: serializeWatchedPrecision(
            row.watched_precision,
            row.watched_at,
          ),
          rewatch_worth: row.rewatch_worth ?? null,
          emotion_tags: Array.isArray(row.emotion_tags) ? row.emotion_tags : [],
          watched_with: Array.isArray(row.watched_with) ? row.watched_with : [],
          created_at: String(row.created_at),
          updated_at: String(row.updated_at),
        }))}
        comments={comments.map((row) => ({
          ...row,
          created_at: String(row.created_at),
        }))}
        wishlist={wishlist.map((row) => ({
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
