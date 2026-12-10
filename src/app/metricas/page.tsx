import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { formatRating, starsLabel } from "@/lib/format";
import {
  parsePeriod,
  periodAverage,
  periodLabel,
  topGenres,
  topMovies,
  type MetricsPeriod,
} from "@/lib/metrics";
import { tmdbPosterUrl } from "@/lib/tmdb-shared";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ periodo?: string }>;
};

const PERIODS: { id: MetricsPeriod; label: string }[] = [
  { id: "semana", label: "Semana" },
  { id: "mes", label: "Mês" },
  { id: "tudo", label: "Tudo" },
];

export default async function MetricasPage({ searchParams }: Props) {
  const params = await searchParams;
  const period = parsePeriod(params.periodo);
  const [avg, movies, genres] = await Promise.all([
    periodAverage(period),
    topMovies(period),
    topGenres(period),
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
          <p>Ranking e hábitos do grupo · {periodLabel(period)}</p>
        </div>
      </div>

      <div className="period-tabs" role="tablist" aria-label="Período">
        {PERIODS.map((p) => (
          <Link
            key={p.id}
            href={p.id === "tudo" ? "/metricas" : `/metricas?periodo=${p.id}`}
            className={`period-tabs__btn${period === p.id ? " is-active" : ""}`}
            role="tab"
            aria-selected={period === p.id}
          >
            {p.label}
          </Link>
        ))}
      </div>

      <section className="metrics-card" aria-label="Média do grupo">
        <p className="metrics-card__label">Média de estrelas</p>
        <p className="metrics-card__value">
          {avg.avg == null ? "—" : starsLabel(avg.avg)}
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
            <p>Por média de notas do grupo</p>
          </div>
        </div>
        {movies.length === 0 ? (
          <EmptyState
            title="Ainda sem ranking"
            actionHref="/buscar"
            actionLabel="Avaliar um filme"
          >
            Quando o grupo marcar notas neste período, o ranking aparece aqui.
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
                      {film.release_year || "Ano —"} · {film.rating_count}{" "}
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
                  <div
                    className="genre-bars__track"
                    aria-hidden
                  >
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
    </main>
  );
}
