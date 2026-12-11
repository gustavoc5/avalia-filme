import type { TmdbMovieSummary } from "@/lib/tmdb-shared";

const KEY = "movie-box:search-history";
const MAX = 8;

export type SearchHistoryItem = {
  id: number;
  title: string;
  poster_path: string | null;
  release_date: string;
  vote_average?: number;
  at: number;
};

export function readSearchHistory(): SearchHistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SearchHistoryItem =>
          !!item &&
          typeof item === "object" &&
          typeof (item as SearchHistoryItem).id === "number" &&
          typeof (item as SearchHistoryItem).title === "string",
      )
      .slice(0, MAX);
  } catch {
    return [];
  }
}

export function pushSearchHistory(
  movie: Pick<
    TmdbMovieSummary,
    "id" | "title" | "poster_path" | "release_date"
  > & { vote_average?: number },
): SearchHistoryItem[] {
  if (typeof window === "undefined") return [];
  const next: SearchHistoryItem = {
    id: movie.id,
    title: movie.title,
    poster_path: movie.poster_path ?? null,
    release_date: movie.release_date ?? "",
    vote_average:
      typeof movie.vote_average === "number" && Number.isFinite(movie.vote_average)
        ? movie.vote_average
        : undefined,
    at: Date.now(),
  };
  const prev = readSearchHistory().filter((item) => item.id !== next.id);
  const list = [next, ...prev].slice(0, MAX);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // ignore quota / private mode
  }
  return list;
}

export function clearSearchHistory(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
