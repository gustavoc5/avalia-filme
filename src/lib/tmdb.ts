import {
  type TmdbMovieDetail,
  type TmdbMovieSummary,
  yearFromDate,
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

function normalizeSummary(raw: Record<string, unknown>, sample = false): TmdbMovieSummary {
  return {
    id: Number(raw.id),
    title: String(raw.title ?? ""),
    overview: String(raw.overview ?? ""),
    poster_path: (raw.poster_path as string | null) ?? null,
    backdrop_path: (raw.backdrop_path as string | null) ?? null,
    release_date: String(raw.release_date ?? ""),
    vote_average: Number(raw.vote_average ?? 0),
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

export async function searchMovies(
  query: string,
): Promise<{ results: TmdbMovieSummary[]; sample: boolean }> {
  const q = query.trim();
  if (!q) return { results: [], sample: false };

  const key = apiKey();
  if (!key) {
    return { results: sampleSearch(q), sample: true };
  }

  const url = new URL("https://api.themoviedb.org/3/search/movie");
  url.searchParams.set("api_key", key);
  url.searchParams.set("query", q);
  url.searchParams.set("language", "pt-BR");
  url.searchParams.set("include_adult", "false");

  const res = await fetch(url.toString(), { next: { revalidate: 60 } });
  if (!res.ok) {
    return { results: sampleSearch(q), sample: true };
  }
  const data = (await res.json()) as { results?: Record<string, unknown>[] };
  return {
    results: (data.results ?? []).slice(0, 20).map((r) => normalizeSummary(r)),
    sample: false,
  };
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

export { yearFromDate as tmdbYear };
