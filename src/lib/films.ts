import { PROFILES, type ProfileId } from "@/lib/profiles";
import type { FilmListItem } from "@/lib/types";

export type FilmPersonFilter = "todos" | ProfileId;
export type FilmSort = "recent" | "rating" | "az";

export const FILM_PERSON_FILTERS: {
  id: FilmPersonFilter;
  label: string;
}[] = [
  { id: "todos", label: "Todos" },
  ...PROFILES.map((p) => ({ id: p.id as FilmPersonFilter, label: p.name })),
];

export const FILM_SORT_OPTIONS: { id: FilmSort; label: string }[] = [
  { id: "recent", label: "Mais recentes" },
  { id: "rating", label: "Nota média" },
  { id: "az", label: "A-Z" },
];

export function filterFilms(
  films: FilmListItem[],
  person: FilmPersonFilter,
): FilmListItem[] {
  if (person === "todos") return films;
  return films.filter((f) => f.raters.includes(person));
}

export function sortFilms(
  films: FilmListItem[],
  sort: FilmSort,
): FilmListItem[] {
  const copy = [...films];
  if (sort === "rating") {
    copy.sort((a, b) => {
      if (b.avg_rating !== a.avg_rating) return b.avg_rating - a.avg_rating;
      return a.title.localeCompare(b.title, "pt-BR", { sensitivity: "base" });
    });
    return copy;
  }
  if (sort === "az") {
    copy.sort((a, b) =>
      a.title.localeCompare(b.title, "pt-BR", { sensitivity: "base" }),
    );
    return copy;
  }
  // recent
  copy.sort(
    (a, b) =>
      new Date(b.last_rated_at).getTime() - new Date(a.last_rated_at).getTime(),
  );
  return copy;
}
