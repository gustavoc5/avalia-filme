"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { WishlistButton } from "@/components/WishlistButton";
import {
  pushSearchHistory,
  readSearchHistory,
  type SearchHistoryItem,
} from "@/lib/search-history";
import {
  tmdbPosterUrl,
  yearFromDate,
  type TmdbMovieSummary,
} from "@/lib/tmdb-shared";

type HighlightState = {
  nowPlaying: TmdbMovieSummary[];
  popular: TmdbMovieSummary[];
};

function rememberMovie(
  movie: Pick<TmdbMovieSummary, "id" | "title" | "poster_path" | "release_date">,
  setHistory: (items: SearchHistoryItem[]) => void,
) {
  setHistory(pushSearchHistory(movie));
}

function ResultActions({
  movie,
  onOpen,
}: {
  movie: TmdbMovieSummary;
  onOpen: () => void;
}) {
  return (
    <div className="search-result-actions">
      <Link
        href={`/filme/${movie.id}#avaliar`}
        className="search-action-chip"
        onClick={onOpen}
      >
        Avaliar
      </Link>
      <WishlistButton
        compact
        tmdbId={movie.id}
        title={movie.title}
        posterPath={movie.poster_path}
      />
    </div>
  );
}

function MovieRow({
  movie,
  onOpen,
}: {
  movie: TmdbMovieSummary;
  onOpen: () => void;
}) {
  const poster = tmdbPosterUrl(movie.poster_path, "w342");
  const year = yearFromDate(movie.release_date);
  const isTv = movie.media_type === "tv";

  const meta = (
    <>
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
        <span>
          {year || "Ano —"}
          {isTv ? " · Série (só listagem)" : ""}
        </span>
      </span>
    </>
  );

  return (
    <li className="search-result-row">
      {isTv ? (
        <div className="search-result search-result--static">{meta}</div>
      ) : (
        <Link
          href={`/filme/${movie.id}`}
          className="search-result"
          onClick={onOpen}
        >
          {meta}
        </Link>
      )}
      {isTv ? null : <ResultActions movie={movie} onOpen={onOpen} />}
    </li>
  );
}

function HistoryRail({
  items,
  onPick,
}: {
  items: SearchHistoryItem[];
  onPick: (item: SearchHistoryItem) => void;
}) {
  if (items.length === 0) return null;
  return (
    <section className="search-rail" aria-label="Recentes">
      <div className="search-rail__head">
        <h2>Recentes</h2>
        <p>Últimos buscados ou avaliados</p>
      </div>
      <ul className="search-rail__list">
        {items.map((item) => {
          const poster = tmdbPosterUrl(item.poster_path, "w342");
          const year = yearFromDate(item.release_date);
          return (
            <li key={item.id}>
              <Link
                href={`/filme/${item.id}`}
                className="search-rail__card"
                onClick={() => onPick(item)}
              >
                <span className="search-rail__poster">
                  {poster ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={poster} alt="" width={92} height={138} />
                  ) : (
                    <span className="poster-fallback">sem arte</span>
                  )}
                </span>
                <span className="search-rail__title">{item.title}</span>
                <span className="search-rail__year">{year || "—"}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function HighlightRail({
  title,
  subtitle,
  movies,
  onOpen,
}: {
  title: string;
  subtitle: string;
  movies: TmdbMovieSummary[];
  onOpen: (movie: TmdbMovieSummary) => void;
}) {
  if (movies.length === 0) return null;
  return (
    <section className="search-rail" aria-label={title}>
      <div className="search-rail__head">
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      <ul className="search-rail__list">
        {movies.map((movie) => {
          const poster = tmdbPosterUrl(movie.poster_path, "w342");
          const year = yearFromDate(movie.release_date);
          return (
            <li key={`${title}-${movie.id}`}>
              <div className="search-rail__card-wrap">
                <Link
                  href={`/filme/${movie.id}`}
                  className="search-rail__card"
                  onClick={() => onOpen(movie)}
                >
                  <span className="search-rail__poster">
                    {poster ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={poster} alt="" width={92} height={138} />
                    ) : (
                      <span className="poster-fallback">sem arte</span>
                    )}
                  </span>
                  <span className="search-rail__title">{movie.title}</span>
                  <span className="search-rail__year">{year || "—"}</span>
                </Link>
                <div className="search-rail__actions">
                  <Link
                    href={`/filme/${movie.id}#avaliar`}
                    className="search-action-chip search-action-chip--tiny"
                    onClick={() => onOpen(movie)}
                  >
                    Avaliar
                  </Link>
                  <WishlistButton
                    compact
                    tmdbId={movie.id}
                    title={movie.title}
                    posterPath={movie.poster_path}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function SearchBox() {
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("");
  const [moviesOnly, setMoviesOnly] = useState(true);
  const [results, setResults] = useState<TmdbMovieSummary[]>([]);
  const [history, setHistory] = useState<SearchHistoryItem[]>([]);
  const [highlights, setHighlights] = useState<HighlightState>({
    nowPlaying: [],
    popular: [],
  });
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [highlightsPending, setHighlightsPending] = useState(true);

  useEffect(() => {
    setHistory(readSearchHistory());
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setHighlightsPending(true);
      try {
        const res = await fetch("/api/tmdb/highlights");
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as HighlightState;
        if (!cancelled) {
          setHighlights({
            nowPlaying: data.nowPlaying ?? [],
            popular: data.popular ?? [],
          });
        }
      } catch {
        /* sample fallback happens server-side; ignore network blip */
      } finally {
        if (!cancelled) setHighlightsPending(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setError("");
      return;
    }

    const handle = window.setTimeout(() => {
      startTransition(async () => {
        try {
          const params = new URLSearchParams({ q });
          if (/^\d{4}$/.test(year.trim())) {
            params.set("year", year.trim());
          }
          params.set("movies_only", moviesOnly ? "1" : "0");
          const res = await fetch(`/api/tmdb/search?${params.toString()}`);
          if (!res.ok) {
            setError("Não foi possível buscar agora.");
            setResults([]);
            return;
          }
          const data = (await res.json()) as {
            results: TmdbMovieSummary[];
          };
          setResults(data.results);
          setError("");
        } catch {
          setError("Falha de rede na busca.");
          setResults([]);
        }
      });
    }, 280);

    return () => window.clearTimeout(handle);
  }, [query, year, moviesOnly]);

  const showIdle = query.trim().length < 2;

  function remember(
    movie: Pick<TmdbMovieSummary, "id" | "title" | "poster_path" | "release_date">,
  ) {
    rememberMovie(movie, setHistory);
  }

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

      <div className="search-filters">
        <label className="search-filters__year" htmlFor="search-year">
          <span>Ano</span>
          <input
            id="search-year"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            placeholder="ex. 2019"
            value={year}
            onChange={(e) =>
              setYear(e.target.value.replace(/\D/g, "").slice(0, 4))
            }
            autoComplete="off"
          />
        </label>
        <label className="search-filters__check">
          <input
            type="checkbox"
            checked={moviesOnly}
            onChange={(e) => setMoviesOnly(e.target.checked)}
          />
          <span>Só filmes</span>
        </label>
      </div>

      {pending ? <p className="search-panel__hint">Buscando…</p> : null}
      {error ? <p className="form-error">{error}</p> : null}

      {!showIdle ? (
        <ul className="search-results">
          {results.map((movie) => (
            <MovieRow
              key={`${movie.media_type ?? "movie"}-${movie.id}`}
              movie={movie}
              onOpen={() => remember(movie)}
            />
          ))}
        </ul>
      ) : (
        <div className="search-idle">
          {highlightsPending ? (
            <p className="search-panel__hint">Carregando destaques…</p>
          ) : null}
          <HistoryRail
            items={history}
            onPick={(item) => remember(item)}
          />
          <HighlightRail
            title="Em cartaz"
            subtitle="Nos cinemas agora"
            movies={highlights.nowPlaying}
            onOpen={remember}
          />
          <HighlightRail
            title="Populares"
            subtitle="Em alta no TMDB"
            movies={highlights.popular}
            onOpen={remember}
          />
        </div>
      )}
    </div>
  );
}
