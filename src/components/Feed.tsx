"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  FeedReaction,
  type LikeState,
} from "@/components/FeedReaction";
import { RatingExtras } from "@/components/RatingExtras";
import { useProfile } from "@/components/ProfileProvider";
import {
  FEED_PERSON_FILTERS,
  buildFeedGroups,
  filterFeedGroups,
  isFeedItemNew,
  readLastSeen,
  writeLastSeen,
  type FeedMovieInput,
  type FeedPersonFilter,
  type FeedRating,
} from "@/lib/feed";
import { isReactionId, type ReactionId } from "@/lib/likes";
import { formatRelativeWhen, starsLabel } from "@/lib/format";
import { getProfile } from "@/lib/profiles";
import { tmdbPosterUrl } from "@/lib/tmdb-shared";
import type { RatingLikeRow } from "@/lib/types";

function pickExtrasSource(ratings: FeedRating[]): FeedRating | null {
  if (ratings.length === 0) return null;
  return (
    [...ratings]
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      )
      .find(
        (r) =>
          r.watched_at ||
          r.rewatch_worth ||
          (r.emotion_tags && r.emotion_tags.length > 0),
      ) ?? ratings[0]
  );
}

function buildLikeMap(
  likes: RatingLikeRow[],
  viewerId: string | null,
): Map<number, LikeState> {
  const map = new Map<number, LikeState>();
  for (const like of likes) {
    const reaction = isReactionId(like.reaction)
      ? like.reaction
      : ("curti" as ReactionId);
    const current = map.get(like.rating_id) ?? {
      rating_id: like.rating_id,
      count: 0,
      my_reaction: null,
      by: [],
    };
    current.by.push({
      profile_id: like.profile_id,
      reaction,
    });
    current.count = current.by.length;
    if (viewerId && like.profile_id === viewerId) {
      current.my_reaction = reaction;
    }
    map.set(like.rating_id, current);
  }
  return map;
}

type Props = {
  rows: FeedMovieInput[];
  likes: RatingLikeRow[];
};

export function Feed({ rows, likes }: Props) {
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

  const groups = useMemo(() => {
    const built = buildFeedGroups(rows);
    return filterFeedGroups(built, person);
  }, [rows, person]);

  const likeMap = useMemo(
    () => buildLikeMap(likes, profile?.id ?? null),
    [likes, profile?.id],
  );

  const newCount = useMemo(() => {
    if (!seenReady) return 0;
    const viewer = profile?.id ?? null;
    return groups.filter((g) => isFeedItemNew(g, lastSeenMs, viewer)).length;
  }, [groups, lastSeenMs, profile?.id, seenReady]);

  return (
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
          {newCount === 1 ? "filme" : "filmes"} desde a última visita
        </p>
      ) : null}

      {groups.length === 0 ? (
        <p className="empty-state">
          Ainda não há notas
          {person !== "todos"
            ? ` de ${FEED_PERSON_FILTERS.find((f) => f.id === person)?.label}`
            : ""}
          . <Link href="/buscar">Busque um filme</Link> e registre a primeira.
        </p>
      ) : (
        <ul className="feed-list">
          {groups.map((group) => {
            const poster = tmdbPosterUrl(group.poster_path, "w342");
            const isNew =
              seenReady &&
              isFeedItemNew(group, lastSeenMs, profile?.id ?? null);
            const multi = group.ratings.length > 1;
            const reactTargets = group.ratings.filter(
              (r) => !profile || r.user_sub !== profile.id,
            );

            return (
              <li
                key={group.tmdb_id}
                className={`feed-item${isNew ? " feed-item--new" : ""}${
                  multi ? " feed-item--multi" : ""
                }`}
              >
                <Link
                  href={`/filme/${group.tmdb_id}`}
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
                    <Link href={`/filme/${group.tmdb_id}`}>
                      <strong>{group.title}</strong>
                    </Link>
                    {isNew ? (
                      <span className="feed-item__badge">Novo</span>
                    ) : null}
                  </div>

                  {multi ? (
                    <div className="feed-item__scores" aria-label="Notas">
                      {group.ratings.map((r) => (
                        <div key={r.id} className="feed-item__score-cell">
                          <Link
                            href={`/perfil/${r.user_sub}`}
                            className="feed-item__who"
                          >
                            {getProfile(r.user_sub)?.name ?? r.user_name}
                          </Link>
                          <span className="feed-item__stars">
                            {starsLabel(r.rating)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="feed-item__meta">
                      <Link href={`/perfil/${group.ratings[0].user_sub}`}>
                        {getProfile(group.ratings[0].user_sub)?.name ??
                          group.ratings[0].user_name}
                      </Link>
                      <span aria-hidden> · </span>
                      <span className="feed-item__stars">
                        {starsLabel(group.ratings[0].rating)}
                      </span>
                      <span aria-hidden> · </span>
                      {formatRelativeWhen(group.latest_at)}
                    </span>
                  )}

                  {group.latest_summary ? (
                    <span className="feed-item__summary">
                      {group.latest_summary}
                    </span>
                  ) : null}

                  {(() => {
                    const extras = pickExtrasSource(group.ratings);
                    if (!extras) return null;
                    return (
                      <RatingExtras
                        className="feed-item__extras"
                        watchedAt={extras.watched_at}
                        rewatchWorth={extras.rewatch_worth}
                        emotionTags={extras.emotion_tags}
                        maxTags={3}
                      />
                    );
                  })()}

                  {multi ? (
                    <span className="feed-item__when">
                      {formatRelativeWhen(group.latest_at)}
                    </span>
                  ) : null}

                  <div className="feed-item__reacts">
                    {(reactTargets.length > 0
                      ? reactTargets
                      : group.ratings
                    ).map((r) => (
                      <FeedReaction
                        key={`react-${r.id}`}
                        ratingId={r.id}
                        ownerSub={r.user_sub}
                        initial={likeMap.get(r.id) ?? null}
                      />
                    ))}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
