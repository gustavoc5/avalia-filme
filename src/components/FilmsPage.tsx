"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import {
  FILM_PERSON_FILTERS,
  FILM_SORT_OPTIONS,
  filterFilms,
  sortFilms,
  type FilmPersonFilter,
  type FilmSort,
} from "@/lib/films";
import { formatRating } from "@/lib/format";
import { getProfile } from "@/lib/profiles";
import { tmdbPosterUrl } from "@/lib/tmdb-shared";
import type { FilmListItem } from "@/lib/types";

type Props = {
  films: FilmListItem[];
};

export function FilmsPage({ films }: Props) {
  const [person, setPerson] = useState<FilmPersonFilter>("todos");
  const [sort, setSort] = useState<FilmSort>("recent");

  const visible = useMemo(
    () => sortFilms(filterFilms(films, person), sort),
    [films, person, sort],
  );

  return (
    <main className="section films-page">
      <div className="section__head">
        <div>
          <h1>Filmes do grupo</h1>
          <p>Tudo que alguém do grupo já registrou</p>
        </div>
      </div>

      <div className="films-toolbar" aria-label="Ordenar e filtrar filmes">
        <div
          className="period-tabs films-toolbar__sort"
          role="tablist"
          aria-label="Ordenar"
        >
          {FILM_SORT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={sort === opt.id}
              className={`period-tabs__btn${sort === opt.id ? " is-active" : ""}`}
              onClick={() => setSort(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div
          className="period-tabs films-toolbar__filter"
          role="tablist"
          aria-label="Filtrar por quem avaliou"
        >
          {FILM_PERSON_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={person === f.id}
              className={`period-tabs__btn${person === f.id ? " is-active" : ""}`}
              onClick={() => setPerson(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title={
            person === "todos"
              ? "Nenhum filme ainda"
              : `Sem filmes de ${FILM_PERSON_FILTERS.find((f) => f.id === person)?.label}`
          }
          actionHref="/buscar"
          actionLabel="Buscar um título"
        >
          {person === "todos"
            ? "Registre a primeira nota para montar a grade do grupo."
            : "Troque o filtro ou avalie um filme com este perfil."}
        </EmptyState>
      ) : (
        <ul className="film-grid">
          {visible.map((film) => {
            const poster = tmdbPosterUrl(film.poster_path, "w342");
            const count = film.rating_count;
            const wishNames = film.wishlist_by
              .map((id) => getProfile(id)?.name ?? id)
              .filter(Boolean);
            const wishLabel =
              wishNames.length === 0
                ? null
                : wishNames.length === 1
                  ? `${wishNames[0]} quer assistir`
                  : `Querem assistir · ${wishNames.join(", ")}`;

            return (
              <li key={film.tmdb_id} className="film-card">
                <Link
                  href={`/filme/${film.tmdb_id}`}
                  className="film-card__link"
                  aria-label={`${film.title}, média ${formatRating(film.avg_rating)} de ${count} ${count === 1 ? "nota" : "notas"}`}
                >
                  <span className="film-card__poster">
                    {poster ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={poster} alt="" width={342} height={513} />
                    ) : (
                      <span className="poster-fallback">sem arte</span>
                    )}
                    {wishLabel ? (
                      <span className="film-card__wish" title={wishLabel}>
                        Quero assistir
                      </span>
                    ) : null}
                  </span>
                  <span className="film-card__meta">
                    <span className="film-card__score">
                      {formatRating(film.avg_rating)}★
                    </span>
                    <span className="film-card__count">
                      {count} {count === 1 ? "nota" : "notas"}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
