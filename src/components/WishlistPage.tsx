"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { WishlistButton } from "@/components/WishlistButton";
import { useProfile } from "@/components/ProfileProvider";
import { formatWhen } from "@/lib/format";
import { getProfile, PROFILES, type ProfileId } from "@/lib/profiles";
import { tmdbPosterUrl } from "@/lib/tmdb-shared";
import type { WishlistRow } from "@/lib/types";

type PersonFilter = "todos" | ProfileId;

const PERSON_FILTERS: { id: PersonFilter; label: string }[] = [
  { id: "todos", label: "Todos" },
  ...PROFILES.map((p) => ({ id: p.id as PersonFilter, label: p.name })),
];

type Props = {
  items: WishlistRow[];
};

export function WishlistPage({ items }: Props) {
  const { profile } = useProfile();
  const [person, setPerson] = useState<PersonFilter>("todos");
  const [picked, setPicked] = useState<WishlistRow | null>(null);
  const [spinKey, setSpinKey] = useState(0);

  const filtered = useMemo(() => {
    if (person === "todos") return items;
    return items.filter((row) => row.profile_id === person);
  }, [items, person]);

  const uniqueMovies = useMemo(() => {
    const seen = new Set<number>();
    const out: WishlistRow[] = [];
    for (const row of filtered) {
      if (seen.has(row.tmdb_id)) continue;
      seen.add(row.tmdb_id);
      out.push(row);
    }
    return out;
  }, [filtered]);

  function sortear() {
    if (uniqueMovies.length === 0) {
      setPicked(null);
      return;
    }
    const index = Math.floor(Math.random() * uniqueMovies.length);
    setPicked(uniqueMovies[index]);
    setSpinKey((k) => k + 1);
  }

  const pickedPoster = picked
    ? tmdbPosterUrl(picked.poster_path, "w342")
    : null;

  return (
    <main className="section">
      <div className="section__head">
        <div>
          <h1>Quero assistir</h1>
          <p>Filmes na lista do grupo</p>
        </div>
      </div>

      <div className="wishlist-draw">
        <button
          type="button"
          className="btn-primary wishlist-draw__btn"
          onClick={sortear}
          disabled={uniqueMovies.length === 0}
        >
          Sortear um filme
        </button>
        <p className="muted wishlist-draw__hint">
          {uniqueMovies.length === 0
            ? "Adicione filmes à lista para sortear o de hoje à noite."
            : `${uniqueMovies.length} ${
                uniqueMovies.length === 1 ? "filme" : "filmes"
              } no filtro atual`}
        </p>
      </div>

      {picked ? (
        <aside
          key={spinKey}
          className="wishlist-pick"
          aria-live="polite"
          aria-label="Filme sorteado"
        >
          <p className="wishlist-pick__label">Hoje à noite</p>
          <div className="wishlist-pick__body">
            <Link
              href={`/filme/${picked.tmdb_id}`}
              className="wishlist-pick__poster"
            >
              {pickedPoster ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pickedPoster} alt="" width={96} height={144} />
              ) : (
                <span className="poster-fallback">sem arte</span>
              )}
            </Link>
            <div className="wishlist-pick__copy">
              <Link href={`/filme/${picked.tmdb_id}`}>
                <strong>{picked.title}</strong>
              </Link>
              <p className="muted">
                Na lista de{" "}
                {getProfile(picked.profile_id)?.name ?? picked.profile_id}
              </p>
              <div className="wishlist-pick__actions">
                <Link
                  href={`/filme/${picked.tmdb_id}`}
                  className="btn-secondary"
                >
                  Abrir filme
                </Link>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={sortear}
                >
                  Sortear de novo
                </button>
              </div>
            </div>
          </div>
        </aside>
      ) : null}

      <div
        className="period-tabs"
        role="tablist"
        aria-label="Filtrar por pessoa"
      >
        {PERSON_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={person === f.id}
            className={`period-tabs__btn${person === f.id ? " is-active" : ""}`}
            onClick={() => {
              setPerson(f.id);
              setPicked(null);
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={
            person === "todos"
              ? "Lista vazia"
              : `Nada na lista de ${PERSON_FILTERS.find((f) => f.id === person)?.label}`
          }
          actionHref="/buscar"
          actionLabel="Buscar e salvar"
        >
          Toque em Quero assistir na página do filme para montar a fila da noite.
        </EmptyState>
      ) : (
        <ul className="film-list wishlist-list">
          {filtered.map((row) => {
            const poster = tmdbPosterUrl(row.poster_path, "w342");
            const who = getProfile(row.profile_id)?.name ?? row.profile_id;
            const mine = profile?.id === row.profile_id;
            return (
              <li key={row.id} className="film-row wishlist-row">
                <Link
                  href={`/filme/${row.tmdb_id}`}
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
                  <Link href={`/filme/${row.tmdb_id}`}>
                    <strong>{row.title}</strong>
                  </Link>
                  <span>
                    {who}
                    {mine ? " · você" : ""} · {formatWhen(row.created_at)}
                  </span>
                  {mine ? (
                    <WishlistButton
                      compact
                      tmdbId={row.tmdb_id}
                      title={row.title}
                      posterPath={row.poster_path}
                      initiallySaved
                    />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
