import type {
  TmdbMovieDetail,
  TmdbMovieSummary,
} from "@/lib/tmdb-shared";

export type { TmdbMovieDetail, TmdbMovieSummary };
export {
  tmdbPosterUrl,
  tmdbBackdropUrl,
  yearFromDate,
} from "@/lib/tmdb-shared";

const SAMPLE_MOVIES: TmdbMovieDetail[] = [
  {
    id: 550,
    title: "Clube da Luta",
    overview:
      "Um homem de escritório sem sono encontra um vendedor de sabão e cria um clube subterrâneo de lutas.",
    poster_path: "/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg",
    backdrop_path: "/fCayJrkfRaCRCTh8GksNAjdehVy.jpg",
    release_date: "1999-10-15",
    vote_average: 8.4,
    runtime: 139,
    genres: [{ id: 18, name: "Drama" }],
    tagline: "As regras são claras.",
    sample: true,
  },
  {
    id: 680,
    title: "Pulp Fiction",
    overview:
      "Histórias entrelaçadas de crime em Los Angeles, com humor negro e diálogos afiados.",
    poster_path: "/d5iIlFn5s0ImszYzBPb8JPIfbXD.jpg",
    backdrop_path: "/suaEOtk1N1sgg2MTM7oZd2cfVp3.jpg",
    release_date: "1994-09-10",
    vote_average: 8.5,
    runtime: 154,
    genres: [{ id: 80, name: "Crime" }],
    tagline: "Você não vai acreditar.",
    sample: true,
  },
  {
    id: 155,
    title: "Batman: O Cavaleiro das Trevas",
    overview:
      "Batman enfrenta o Coringa enquanto Gotham tenta se livrar do crime organizado.",
    poster_path: "/qJ2tW6WMUDux911r6m7haRef0WH.jpg",
    backdrop_path: "/hqkIcbrOHL86UncnHIsHVcVmzue.jpg",
    release_date: "2008-07-16",
    vote_average: 8.5,
    runtime: 152,
    genres: [
      { id: 28, name: "Ação" },
      { id: 80, name: "Crime" },
    ],
    tagline: "Por que tão sério?",
    sample: true,
  },
  {
    id: 496243,
    title: "Parasita",
    overview:
      "Uma família pobre se infiltra na casa de uma família rica, com consequências inesperadas.",
    poster_path: "/7IiTTgloJzvGI1TAYymCfbfl3zT.jpg",
    backdrop_path: "/TU9NpiU23EXEYBRbvL1hA5zZ0.jpg",
    release_date: "2019-05-30",
    vote_average: 8.5,
    runtime: 132,
    genres: [
      { id: 35, name: "Comédia" },
      { id: 53, name: "Thriller" },
    ],
    tagline: "Aja como se fosse da casa.",
    sample: true,
  },
  {
    id: 13,
    title: "Forrest Gump",
    overview:
      "Forrest Gump atravessa décadas da história americana com inocência e coração aberto.",
    poster_path: "/arw2vcBveWOVZr6pxd9XTd1TdQa.jpg",
    backdrop_path: "/qdIMWbXBktYqpZKE5s2AgMll9TV.jpg",
    release_date: "1994-06-23",
    vote_average: 8.5,
    runtime: 142,
    genres: [
      { id: 35, name: "Comédia" },
      { id: 18, name: "Drama" },
    ],
    tagline: "A vida é como uma caixa de chocolates.",
    sample: true,
  },
];

function apiKey(): string {
  return process.env.TMDB_API_KEY?.trim() ?? "";
}

function normalizeSummary(
  raw: Record<string, unknown>,
  sample = false,
  mediaType: "movie" | "tv" = "movie",
): TmdbMovieSummary {
  const title =
    mediaType === "tv"
      ? String(raw.name ?? raw.title ?? "")
      : String(raw.title ?? raw.name ?? "");
  const release =
    mediaType === "tv"
      ? String(raw.first_air_date ?? raw.release_date ?? "")
      : String(raw.release_date ?? raw.first_air_date ?? "");
  return {
    id: Number(raw.id),
    title,
    overview: String(raw.overview ?? ""),
    poster_path: (raw.poster_path as string | null) ?? null,
    backdrop_path: (raw.backdrop_path as string | null) ?? null,
    release_date: release,
    vote_average: Number(raw.vote_average ?? 0),
    media_type: mediaType,
    sample,
  };
}

function sampleSearch(query: string): TmdbMovieSummary[] {
  const q = query.trim().toLowerCase();
  const filtered = SAMPLE_MOVIES.filter((m) =>
    m.title.toLowerCase().includes(q),
  );
  return (filtered.length > 0 ? filtered : SAMPLE_MOVIES).map((m) => ({
    ...m,
    sample: true,
  }));
}

/** Always searches movies only (`/search/movie`). */
export async function searchMovies(
  query: string,
): Promise<{ results: TmdbMovieSummary[]; sample: boolean }> {
  const q = query.trim();
  if (!q) return { results: [], sample: false };

  const key = apiKey();
  if (!key) {
    return {
      results: sampleSearch(q),
      sample: true,
    };
  }

  const url = new URL("https://api.themoviedb.org/3/search/movie");
  url.searchParams.set("api_key", key);
  url.searchParams.set("query", q);
  url.searchParams.set("language", "pt-BR");
  url.searchParams.set("include_adult", "false");

  const res = await fetch(url.toString(), { next: { revalidate: 60 } });
  if (!res.ok) {
    return {
      results: sampleSearch(q),
      sample: true,
    };
  }
  const data = (await res.json()) as { results?: Record<string, unknown>[] };
  const results = (data.results ?? [])
    .map((r) => normalizeSummary(r, false, "movie"))
    .filter((r) => Number.isFinite(r.id) && r.id > 0);

  return {
    results: results.slice(0, 20),
    sample: false,
  };
}

type MovieListPath =
  | "movie/now_playing"
  | "movie/popular"
  | "trending/movie/week";

function sampleList(
  which: "now" | "trend",
): { results: TmdbMovieSummary[]; sample: boolean } {
  const half = SAMPLE_MOVIES.filter((_, i) =>
    which === "now" ? i % 2 === 0 : i % 2 === 1,
  ).map((m) => ({ ...m, sample: true as const }));
  return { results: half, sample: true };
}

async function fetchMovieList(
  path: MovieListPath,
  limit = 12,
): Promise<{ results: TmdbMovieSummary[]; sample: boolean }> {
  const key = apiKey();
  if (!key) {
    return sampleList(path.includes("trending") ? "trend" : "now");
  }

  const url = new URL(`https://api.themoviedb.org/3/${path}`);
  url.searchParams.set("api_key", key);
  url.searchParams.set("language", "pt-BR");
  url.searchParams.set("page", "1");
  if (path.startsWith("movie/")) {
    url.searchParams.set("region", "BR");
  }

  const res = await fetch(url.toString(), { next: { revalidate: 300 } });
  if (!res.ok) {
    return sampleList(path.includes("trending") ? "trend" : "now");
  }
  const data = (await res.json()) as { results?: Record<string, unknown>[] };
  return {
    results: (data.results ?? [])
      .slice(0, limit)
      .map((r) => normalizeSummary(r, false, "movie")),
    sample: false,
  };
}

export async function getNowPlaying(): Promise<{
  results: TmdbMovieSummary[];
  sample: boolean;
}> {
  return fetchMovieList("movie/now_playing", 12);
}

/** Weekly trending — usually more distinct from theatrical now_playing. */
export async function getTrendingWeek(): Promise<{
  results: TmdbMovieSummary[];
  sample: boolean;
}> {
  return fetchMovieList("trending/movie/week", 24);
}

export async function getPopular(): Promise<{
  results: TmdbMovieSummary[];
  sample: boolean;
}> {
  return fetchMovieList("movie/popular", 12);
}

/** Drop ids already shown in another rail; keep order of `list`. */
export function excludeMovieIds(
  list: TmdbMovieSummary[],
  exclude: Iterable<number>,
  limit = 12,
): TmdbMovieSummary[] {
  const blocked = new Set(exclude);
  const out: TmdbMovieSummary[] = [];
  for (const movie of list) {
    if (blocked.has(movie.id)) continue;
    out.push(movie);
    if (out.length >= limit) break;
  }
  return out;
}

export async function getMovie(
  id: number,
): Promise<{ movie: TmdbMovieDetail | null; sample: boolean }> {
  const key = apiKey();
  if (!key) {
    const sample = SAMPLE_MOVIES.find((m) => m.id === id) ?? null;
    return { movie: sample, sample: true };
  }

  const url = new URL(`https://api.themoviedb.org/3/movie/${id}`);
  url.searchParams.set("api_key", key);
  url.searchParams.set("language", "pt-BR");

  const res = await fetch(url.toString(), { next: { revalidate: 300 } });
  if (!res.ok) {
    const sample = SAMPLE_MOVIES.find((m) => m.id === id) ?? null;
    return { movie: sample, sample: true };
  }
  const raw = (await res.json()) as Record<string, unknown>;
  const genres = Array.isArray(raw.genres)
    ? (raw.genres as { id: number; name: string }[])
    : [];
  return {
    movie: {
      ...normalizeSummary(raw),
      runtime: raw.runtime == null ? null : Number(raw.runtime),
      genres,
      tagline: String(raw.tagline ?? ""),
    },
    sample: false,
  };
}

export { yearFromDate as tmdbYear } from "@/lib/tmdb-shared";
