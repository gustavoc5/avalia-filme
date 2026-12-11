import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { RatingExtras } from "@/components/RatingExtras";
import { formatRating, formatWhen, starsLabel } from "@/lib/format";
import {
  isEveryone,
  metricsHref,
  parsePeriod,
  parsePeople,
  peopleScopeLabel,
  periodAverage,
  periodLabel,
  togglePersonInFilter,
  topGenres,
  topMovies,
  type MetricsPeriod,
} from "@/lib/metrics";
import { loadPeopleRatings } from "@/lib/person-profile";
import { getProfile, PROFILES, type ProfileId } from "@/lib/profiles";
import { tmdbPosterUrl } from "@/lib/tmdb-shared";
import type { RewatchWorth } from "@/lib/emotions";

type Props = {
  searchParams: Promise<{ periodo?: string; quem?: string | string[] }>;
};

const PERIODS: { id: MetricsPeriod; label: string }[] = [
  { id: "semana", label: "Semana" },
  { id: "mes", label: "Mês" },
  { id: "tudo", label: "Tudo" },
];

function namesPhrase(names: string[]): string {
  if (names.length === 0) return "o grupo";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} e ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

export default async function MetricasPage({ searchParams }: Props) {
  const params = await searchParams;
  const period = parsePeriod(params.periodo);
  const people = parsePeople(params.quem);
  const everyone = isEveryone(people);
  const selectedNames = people
    .map((id) => getProfile(id)?.name)
    .filter((n): n is string => Boolean(n));
  const whoPhrase = everyone ? "o grupo" : namesPhrase(selectedNames);

  const [avg, movies, genres, peopleStats] = await Promise.all([
    periodAverage(period, people),
    topMovies(period, people),
    topGenres(period, people),
    everyone ? Promise.resolve(null) : loadPeopleRatings(people, period),
  ]);

  const maxGenreHits = genres.reduce(
    (max, g) => Math.max(max, Number(g.hits) || 0),
    0,
  );

  return (
    <main className="section metrics">
      <div className="section__head">
        <div>
          <h1>Métricas</h1>
          <p>
            {peopleScopeLabel(people)} · {periodLabel(period)}
          </p>
        </div>
      </div>

      <div
        className="period-tabs"
        role="group"
        aria-label="Pessoas (pode marcar mais de uma)"
      >
        <Link
          href={metricsHref({ periodo: period })}
          className={`period-tabs__btn${everyone ? " is-active" : ""}`}
          aria-pressed={everyone}
        >
          Todos
        </Link>
        {PROFILES.map((p) => {
          const active = !everyone && people.includes(p.id);
          const next = togglePersonInFilter(people, p.id);
          return (
            <Link
              key={p.id}
              href={metricsHref({ periodo: period, quem: next })}
              className={`period-tabs__btn${active ? " is-active" : ""}`}
              aria-pressed={active}
            >
              {p.name}
            </Link>
          );
        })}
      </div>

      <div className="period-tabs" role="tablist" aria-label="Período">
        {PERIODS.map((p) => (
          <Link
            key={p.id}
            href={metricsHref({ periodo: p.id, quem: people })}
            className={`period-tabs__btn${period === p.id ? " is-active" : ""}`}
            role="tab"
            aria-selected={period === p.id}
          >
            {p.label}
          </Link>
        ))}
      </div>

      <section className="metrics-card" aria-label={`Média de ${whoPhrase}`}>
        <p className="metrics-card__label">Média de estrelas</p>
        <p className="metrics-card__value">
          {avg.avg == null ? "-" : starsLabel(avg.avg)}
        </p>
        <p className="metrics-card__meta">
          {avg.count === 0
            ? "Nenhuma nota neste período"
            : `${avg.count} ${avg.count === 1 ? "nota" : "notas"}`}
        </p>
      </section>

      <section className="metrics-block">
        <div className="section__head">
          <div>
            <h2>Melhores filmes</h2>
            <p>
              {everyone
                ? "Por média de notas do grupo"
                : `Por notas de ${whoPhrase}`}
            </p>
          </div>
        </div>
        {movies.length === 0 ? (
          <EmptyState
            title="Ainda sem ranking"
            actionHref="/buscar"
            actionLabel="Avaliar um filme"
          >
            {everyone
              ? "Quando o grupo marcar notas neste período, o ranking aparece aqui."
              : `Quando ${whoPhrase} marcar notas neste período, o ranking aparece aqui.`}
          </EmptyState>
        ) : (
          <ol className="rank-list">
            {movies.map((film, index) => {
              const poster = tmdbPosterUrl(film.poster_path, "w342");
              return (
                <li key={film.tmdb_id} className="rank-row">
                  <span className="rank-row__pos" aria-hidden>
                    {index + 1}
                  </span>
                  <Link
                    href={`/filme/${film.tmdb_id}`}
                    className="rank-row__poster"
                  >
                    {poster ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={poster} alt="" width={56} height={84} />
                    ) : (
                      <span className="poster-fallback">sem arte</span>
                    )}
                  </Link>
                  <div className="rank-row__body">
                    <Link href={`/filme/${film.tmdb_id}`}>
                      <strong>{film.title}</strong>
                    </Link>
                    <span>
                      {film.release_year || "Sem ano"} · {film.rating_count}{" "}
                      {Number(film.rating_count) === 1 ? "nota" : "notas"}
                    </span>
                  </div>
                  <div className="rank-row__score">
                    {formatRating(film.avg_rating)}★
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="metrics-block">
        <div className="section__head">
          <div>
            <h2>Gêneros mais vistos</h2>
            <p>Com base nas notas (e gêneros do filme)</p>
          </div>
        </div>
        {genres.length === 0 ? (
          <EmptyState title="Ainda sem gêneros">
            Avalie filmes neste período para popular esta lista.
          </EmptyState>
        ) : (
          <ul className="genre-bars">
            {genres.map((g) => {
              const hits = Number(g.hits) || 0;
              const width =
                maxGenreHits > 0
                  ? Math.max(8, Math.round((hits / maxGenreHits) * 100))
                  : 0;
              return (
                <li key={g.genre_name} className="genre-bars__row">
                  <div className="genre-bars__meta">
                    <strong>{g.genre_name}</strong>
                    <span>
                      {hits} {hits === 1 ? "nota" : "notas"}
                    </span>
                  </div>
                  <div className="genre-bars__track" aria-hidden>
                    <span
                      className="genre-bars__fill"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {peopleStats ? (
        <>
          <section className="person-emotions" aria-label="Emoções mais usadas">
            <div className="section__head">
              <div>
                <h2>Emoções mais usadas</h2>
                <p>Tags que {whoPhrase} mais marca</p>
              </div>
            </div>
            {peopleStats.topEmotions.length === 0 ? (
              <EmptyState title="Nenhuma emoção ainda">
                Quando {whoPhrase} marcar tags nas notas, elas aparecem aqui.
              </EmptyState>
            ) : (
              <ul className="emotion-rank">
                {peopleStats.topEmotions.map((item) => (
                  <li key={item.tag}>
                    <span className="emotion-rank__tag">{item.tag}</span>
                    <span className="emotion-rank__count">{item.count}×</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label={`Filmes de ${whoPhrase}`}>
            <div className="section__head">
              <div>
                <h2>Filmes</h2>
                <p>Notas de {whoPhrase} neste período</p>
              </div>
            </div>
            {peopleStats.films.length === 0 ? (
              <EmptyState
                title="Sem notas ainda"
                actionHref="/buscar"
                actionLabel="Buscar um filme"
              >
                As avaliações de {whoPhrase} vão aparecer nesta lista.
              </EmptyState>
            ) : (
              <ul className="film-list person-film-list">
                {peopleStats.films.map((film) => {
                  const poster = tmdbPosterUrl(film.poster_path, "w342");
                  const who =
                    getProfile(film.user_sub as ProfileId)?.name ??
                    film.user_name;
                  const showWho = people.length > 1;
                  return (
                    <li key={film.id} className="film-row">
                      <Link
                        href={`/filme/${film.tmdb_id}`}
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
                        <Link href={`/filme/${film.tmdb_id}`}>
                          <strong>{film.title}</strong>
                        </Link>
                        <span>
                          {showWho ? `${who} · ` : ""}
                          {starsLabel(film.rating)}
                          {film.release_year ? ` · ${film.release_year}` : ""}
                          {" · "}
                          {formatWhen(film.updated_at)}
                        </span>
                        {film.summary ? (
                          <span className="person-film__summary">
                            {film.summary}
                          </span>
                        ) : null}
                        <RatingExtras
                          watchedAt={film.watched_at}
                          watchedPrecision={film.watched_precision}
                          rewatchWorth={
                            film.rewatch_worth as RewatchWorth | null
                          }
                          emotionTags={film.emotion_tags}
                          watchedWith={film.watched_with}
                          maxTags={4}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </main>
  );
}
