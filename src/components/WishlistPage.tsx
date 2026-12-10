"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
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

  const filtered = useMemo(() => {
    if (person === "todos") return items;
    return items.filter((row) => row.profile_id === person);
  }, [items, person]);

  return (
    <main className="section">
      <div className="section__head">
        <div>
          <h1>Quero assistir</h1>
          <p>Filmes na lista do grupo</p>
        </div>
      </div>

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
            onClick={() => setPerson(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="empty-state">
          Ninguém
          {person !== "todos"
            ? ` (${PERSON_FILTERS.find((f) => f.id === person)?.label})`
            : ""}{" "}
          na lista ainda.{" "}
          <Link href="/buscar">Busque um filme</Link> e toque em Quero assistir.
        </p>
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
