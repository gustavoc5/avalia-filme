"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import {
  tmdbPosterUrl,
  yearFromDate,
  type TmdbMovieSummary,
} from "@/lib/tmdb-shared";

export function SearchBox() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TmdbMovieSummary[]>([]);
  const [sample, setSample] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSample(false);
      setError("");
      return;
    }

    const handle = window.setTimeout(() => {
      startTransition(async () => {
        try {
          const res = await fetch(`/api/tmdb/search?q=${encodeURIComponent(q)}`);
          if (!res.ok) {
            setError("Não foi possível buscar agora.");
            setResults([]);
            return;
          }
          const data = (await res.json()) as {
            results: TmdbMovieSummary[];
            sample: boolean;
          };
          setResults(data.results);
          setSample(data.sample);
          setError("");
        } catch {
          setError("Falha de rede na busca.");
          setResults([]);
        }
      });
    }, 280);

    return () => window.clearTimeout(handle);
  }, [query]);

  return (
    <div className="search-panel">
      <label className="search-panel__label" htmlFor="movie-search">
        Buscar filme
      </label>
      <input
        id="movie-search"
        className="search-panel__input"
        type="search"
        inputMode="search"
        enterKeyHint="search"
        placeholder="Digite o nome do filme…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        autoFocus
      />
      <p className="search-panel__hint">
        {pending
          ? "Buscando…"
          : sample
            ? "Modo amostra: resultados locais (TMDB_API_KEY ausente)"
            : "Catálogo ao vivo via TMDB"}
      </p>
      {error ? <p className="form-error">{error}</p> : null}
      <ul className="search-results">
        {results.map((movie) => {
          const poster = tmdbPosterUrl(movie.poster_path, "w342");
          const year = yearFromDate(movie.release_date);
          return (
            <li key={movie.id}>
              <Link href={`/filme/${movie.id}`} className="search-result">
                <span className="search-result__poster">
                  {poster ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={poster} alt="" width={68} height={102} />
                  ) : (
                    <span className="poster-fallback">sem arte</span>
                  )}
                </span>
                <span className="search-result__meta">
                  <strong>{movie.title}</strong>
                  <span>{year || "Ano —"}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
