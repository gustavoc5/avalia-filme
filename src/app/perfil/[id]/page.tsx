import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/EmptyState";
import { RatingExtras } from "@/components/RatingExtras";
import { formatRating, formatWhen, starsLabel } from "@/lib/format";
import { isProfileId, PROFILES } from "@/lib/profiles";
import { loadPersonProfile } from "@/lib/person-profile";
import { tmdbPosterUrl } from "@/lib/tmdb-shared";
import type { RewatchWorth } from "@/lib/emotions";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function PerfilPage({ params }: Props) {
  const { id: raw } = await params;
  if (!isProfileId(raw)) notFound();

  const stats = await loadPersonProfile(raw);
  if (!stats) notFound();

  return (
    <main className="section person-profile">
      <div className="section__head">
        <div>
          <p className="person-profile__eyebrow">Perfil</p>
          <h1>Filmes do {stats.name}</h1>
          <p>
            {stats.filmCount === 0
              ? "Ainda sem notas"
              : `${stats.filmCount} ${
                  stats.filmCount === 1 ? "filme" : "filmes"
                } · média ${
                  stats.avgRating == null
                    ? "-"
                    : starsLabel(stats.avgRating)
                }`}
          </p>
        </div>
      </div>

      <nav className="period-tabs" aria-label="Perfis do grupo">
        {PROFILES.map((p) => (
          <Link
            key={p.id}
            href={`/perfil/${p.id}`}
            className={`period-tabs__btn${p.id === stats.profileId ? " is-active" : ""}`}
            aria-current={p.id === stats.profileId ? "page" : undefined}
          >
            {p.name}
          </Link>
        ))}
      </nav>

      <section className="person-stats" aria-label="Resumo">
        <div className="person-stats__card">
          <p className="person-stats__label">Média</p>
          <p className="person-stats__value">
            {stats.avgRating == null ? "-" : formatRating(stats.avgRating)}
            {stats.avgRating != null ? "★" : ""}
          </p>
        </div>
        <div className="person-stats__card">
          <p className="person-stats__label">Filmes</p>
          <p className="person-stats__value">{stats.filmCount}</p>
        </div>
      </section>

      <section className="person-emotions" aria-label="Emoções mais usadas">
        <div className="section__head">
          <div>
            <h2>Emoções mais usadas</h2>
            <p>Tags que {stats.name} mais marca</p>
          </div>
        </div>
        {stats.topEmotions.length === 0 ? (
          <EmptyState title="Nenhuma emoção ainda">
            Quando {stats.name} marcar tags nas notas, elas aparecem aqui.
          </EmptyState>
        ) : (
          <ul className="emotion-rank">
            {stats.topEmotions.map((item) => (
              <li key={item.tag}>
                <span className="emotion-rank__tag">{item.tag}</span>
                <span className="emotion-rank__count">
                  {item.count}×
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label={`Filmes do ${stats.name}`}>
        <div className="section__head">
          <div>
            <h2>Filmes</h2>
            <p>Notas de {stats.name}</p>
          </div>
        </div>
        {stats.films.length === 0 ? (
          <EmptyState
            title="Sem notas ainda"
            actionHref="/buscar"
            actionLabel="Buscar um filme"
          >
            As avaliações de {stats.name} vão aparecer nesta lista.
          </EmptyState>
        ) : (
          <ul className="film-list person-film-list">
            {stats.films.map((film) => {
              const poster = tmdbPosterUrl(film.poster_path, "w342");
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
                      {starsLabel(film.rating)}
                      {film.release_year ? ` · ${film.release_year}` : ""}
                      {" · "}
                      {formatWhen(film.updated_at)}
                    </span>
                    {film.summary ? (
                      <span className="person-film__summary">{film.summary}</span>
                    ) : null}
                    <RatingExtras
                      watchedAt={film.watched_at}
                      watchedPrecision={film.watched_precision}
                      rewatchWorth={film.rewatch_worth as RewatchWorth | null}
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
    </main>
  );
}
