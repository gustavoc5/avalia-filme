"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  FeedReaction,
  type LikeState,
} from "@/components/FeedReaction";
import { EmptyState } from "@/components/EmptyState";
import { RatingExtras } from "@/components/RatingExtras";
import { useProfile } from "@/components/ProfileProvider";
import {
  buildPendingToRate,
  FEED_PERSON_FILTERS,
  filterFeedItems,
  isFeedRatingNew,
  readLastSeen,
  writeLastSeen,
  type FeedMovieInput,
  type FeedPersonFilter,
} from "@/lib/feed";
import { formatRelativeWhen, starsLabel } from "@/lib/format";
import { getProfile } from "@/lib/profiles";
import { tmdbPosterUrl } from "@/lib/tmdb-shared";
import type { RatingLikeRow } from "@/lib/types";

function buildLikeMap(
  likes: RatingLikeRow[],
  viewerId: string | null,
): Map<number, LikeState> {
  const map = new Map<number, LikeState>();
  for (const like of likes) {
    const current = map.get(like.rating_id) ?? {
      rating_id: like.rating_id,
      count: 0,
      liked: false,
      by: [],
    };
    current.by.push({ profile_id: like.profile_id });
    current.count = current.by.length;
    if (viewerId && like.profile_id === viewerId) {
      current.liked = true;
    }
    map.set(like.rating_id, current);
  }
  return map;
}

type Props = {
  rows: FeedMovieInput[];
  taggedRows?: FeedMovieInput[];
  ratedPairs?: { user_sub: string; tmdb_id: number }[];
  likes: RatingLikeRow[];
};

export function Feed({
  rows,
  taggedRows = rows,
  ratedPairs,
  likes,
}: Props) {
  const { ready, profile } = useProfile();
  const [person, setPerson] = useState<FeedPersonFilter>("todos");
  const [lastSeenMs, setLastSeenMs] = useState<number | null>(null);
  const [seenReady, setSeenReady] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const profileId = profile?.id ?? null;
    const previous = readLastSeen(profileId);
    setLastSeenMs(previous);
    setSeenReady(true);
    writeLastSeen(profileId);
  }, [ready, profile?.id]);

  const items = useMemo(
    () => filterFeedItems(rows, person),
    [rows, person],
  );

  const pending = useMemo(
    () =>
      buildPendingToRate(
        taggedRows,
        profile?.id ?? null,
        ratedPairs ?? taggedRows,
      ),
    [taggedRows, profile?.id, ratedPairs],
  );

  const likeMap = useMemo(
    () => buildLikeMap(likes, profile?.id ?? null),
    [likes, profile?.id],
  );

  const newCount = useMemo(() => {
    if (!seenReady) return 0;
    const viewer = profile?.id ?? null;
    return items.filter((item) =>
      isFeedRatingNew(item, lastSeenMs, viewer),
    ).length;
  }, [items, lastSeenMs, profile?.id, seenReady]);

  return (
    <>
      {pending.length > 0 ? (
        <section className="section pending-rate" aria-label="A avaliar">
          <div className="section__head">
            <div>
              <h2>A avaliar</h2>
              <p>
                Filmes que você viu com alguém do grupo e ainda não registrou
                nota
              </p>
            </div>
          </div>
          <ul className="pending-rate__list">
            {pending.map((item) => {
              const poster = tmdbPosterUrl(item.poster_path, "w342");
              const withNames = item.tagged_by.map((t) => t.name).join(", ");
              return (
                <li key={item.tmdb_id} className="pending-rate__item">
                  <Link
                    href={`/filme/${item.tmdb_id}#avaliar`}
                    className="pending-rate__poster"
                  >
                    {poster ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={poster} alt="" width={56} height={84} />
                    ) : (
                      <span className="poster-fallback">sem arte</span>
                    )}
                  </Link>
                  <div className="pending-rate__body">
                    <Link href={`/filme/${item.tmdb_id}#avaliar`}>
                      <strong>{item.title}</strong>
                    </Link>
                    <span className="pending-rate__meta">
                      Viu com {withNames}
                    </span>
                    <Link
                      href={`/filme/${item.tmdb_id}#avaliar`}
                      className="pending-rate__cta"
                    >
                      Avaliar agora
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="section feed">
        <div className="section__head">
          <div>
            <h2>Feed</h2>
          </div>
        </div>

        <div
          className="period-tabs feed-filters"
          role="tablist"
          aria-label="Filtrar por pessoa"
        >
          {FEED_PERSON_FILTERS.map((f) => (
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

        {seenReady && newCount > 0 ? (
          <p className="feed-new-banner" role="status">
            Novo pra você · {newCount}{" "}
            {newCount === 1 ? "nota" : "notas"} desde a última visita
          </p>
        ) : null}

        {items.length === 0 ? (
          <EmptyState
            title={
              person === "todos"
                ? "Feed quieto por enquanto"
                : `Sem notas de ${FEED_PERSON_FILTERS.find((f) => f.id === person)?.label}`
            }
            actionHref="/buscar"
            actionLabel="Buscar um filme"
          >
            {person === "todos"
              ? "Quando alguém avaliar, a nota aparece aqui com estrelas e emoções."
              : "Troque o filtro ou registre a primeira nota desta pessoa."}
          </EmptyState>
        ) : (
          <ul className="feed-list">
            {items.map((item) => {
              const poster = tmdbPosterUrl(item.poster_path, "w342");
              const isNew =
                seenReady &&
                isFeedRatingNew(item, lastSeenMs, profile?.id ?? null);
              const who =
                getProfile(item.user_sub)?.name ?? item.user_name;

              return (
                <li
                  key={item.id}
                  className={`feed-item${isNew ? " feed-item--new" : ""}`}
                >
                  <Link
                    href={`/filme/${item.tmdb_id}`}
                    className="feed-item__poster"
                  >
                    {poster ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={poster} alt="" width={56} height={84} />
                    ) : (
                      <span className="poster-fallback">sem arte</span>
                    )}
                  </Link>

                  <div className="feed-item__body">
                    <div className="feed-item__title-row">
                      <Link href={`/filme/${item.tmdb_id}`}>
                        <strong>{item.title}</strong>
                      </Link>
                      {isNew ? (
                        <span className="feed-item__badge">Novo</span>
                      ) : null}
                    </div>

                    <span className="feed-item__meta">
                      <Link href={`/metricas?quem=${item.user_sub}`}>
                        {who}
                      </Link>
                      <span aria-hidden> · </span>
                      <span className="feed-item__stars">
                        {starsLabel(item.rating)}
                      </span>
                      <span aria-hidden> · </span>
                      {formatRelativeWhen(item.created_at)}
                    </span>

                    {item.summary ? (
                      <span className="feed-item__summary">{item.summary}</span>
                    ) : null}

                    <RatingExtras
                      className="feed-item__extras"
                      watchedAt={item.watched_at}
                      watchedPrecision={item.watched_precision}
                      rewatchWorth={item.rewatch_worth}
                      emotionTags={item.emotion_tags}
                      watchedWith={item.watched_with}
                      maxTags={4}
                    />

                    <div className="feed-item__reacts">
                      <FeedReaction
                        ratingId={item.id}
                        ownerSub={item.user_sub}
                        initial={likeMap.get(item.id) ?? null}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
