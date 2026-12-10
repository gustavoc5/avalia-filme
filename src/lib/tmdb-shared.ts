export type TmdbMovieSummary = {
  id: number;
  title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
  /** Present when search can mix movies and TV. */
  media_type?: "movie" | "tv";
  sample?: boolean;
};

export type TmdbMovieDetail = TmdbMovieSummary & {
  runtime: number | null;
  genres: { id: number; name: string }[];
  tagline: string;
};

export function tmdbPosterUrl(
  path: string | null | undefined,
  size: "w342" | "w500" | "w780" | "original" = "w500",
): string | null {
  if (!path) return null;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export function tmdbBackdropUrl(
  path: string | null | undefined,
  size: "w780" | "w1280" | "original" = "w1280",
): string | null {
  if (!path) return null;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export function yearFromDate(date: string | null | undefined): string {
  if (!date || date.length < 4) return "";
  return date.slice(0, 4);
}
