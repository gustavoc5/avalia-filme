"use client";

import { CommentForm } from "@/components/CommentForm";
import { RateForm } from "@/components/RateForm";
import { RatingExtras } from "@/components/RatingExtras";
import { WishlistButton } from "@/components/WishlistButton";
import { useProfile } from "@/components/ProfileProvider";
import { serializeWatchedAt, type RewatchWorth } from "@/lib/emotions";
import { formatWhen, starsLabel } from "@/lib/format";
import { getProfile } from "@/lib/profiles";
import type { CommentRow, RatingRow, WishlistRow } from "@/lib/types";

type Props = {
  tmdbId: number;
  title: string;
  posterPath: string | null;
  releaseYear: string;
  genres?: { id?: number; name: string }[];
  ratings: RatingRow[];
  comments: CommentRow[];
  wishlist: WishlistRow[];
};

export function MovieActions({
  tmdbId,
  title,
  posterPath,
  releaseYear,
  genres = [],
  ratings,
  comments,
  wishlist,
}: Props) {
  const { profile } = useProfile();
  const mine = profile
    ? ratings.find((r) => r.user_sub === profile.id)
    : undefined;
  const mineWish = profile
    ? wishlist.some((w) => w.profile_id === profile.id)
    : false;

  return (
    <div className="movie-grid">
      <div className="panel-block">
        <div className="wishlist-detail">
          <WishlistButton
            key={`wish-${profile?.id ?? "none"}`}
            tmdbId={tmdbId}
            title={title}
            posterPath={posterPath}
            initiallySaved={mineWish}
          />
          {wishlist.length > 0 ? (
            <p className="wishlist-detail__who muted">
              Na lista:{" "}
              {wishlist
                .map((w) => getProfile(w.profile_id)?.name ?? w.profile_id)
                .join(", ")}
            </p>
          ) : null}
        </div>

        <RateForm
          key={`rate-${profile?.id ?? "none"}`}
          tmdbId={tmdbId}
          title={title}
          posterPath={posterPath}
          releaseYear={releaseYear}
          genres={genres}
          initialRating={mine ? Number(mine.rating) : 3}
          initialSummary={mine?.summary ?? ""}
          initialWatchedAt={serializeWatchedAt(mine?.watched_at) ?? ""}
          initialRewatchWorth={(mine?.rewatch_worth as RewatchWorth | null) ?? null}
          initialEmotionTags={
            Array.isArray(mine?.emotion_tags) ? mine.emotion_tags : []
          }
        />

        <h2 style={{ marginTop: "2rem" }}>Notas do grupo</h2>
        {ratings.length === 0 ? (
          <p className="empty-state">Nenhuma nota ainda neste filme.</p>
        ) : (
          <ul className="group-ratings">
            {ratings.map((row) => (
              <li key={row.id}>
                <div className="group-ratings__top">
                  <strong>
                    {row.user_name}
                    {profile && row.user_sub === profile.id ? " · você" : ""}
                  </strong>
                  <span>{starsLabel(row.rating)}</span>
                </div>
                {row.summary ? <p>{row.summary}</p> : null}
                <RatingExtras
                  watchedAt={row.watched_at}
                  rewatchWorth={row.rewatch_worth as RewatchWorth | null}
                  emotionTags={row.emotion_tags}
                  maxTags={6}
                />
                <p className="muted">{formatWhen(row.updated_at)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="panel-block">
        <h2>Comentários</h2>
        {comments.length === 0 ? (
          <p className="empty-state">Seja o primeiro a comentar.</p>
        ) : (
          <ul className="comment-list">
            {comments.map((row) => (
              <li key={row.id}>
                <div className="comment-list__top">
                  <strong>
                    {row.user_name}
                    {profile && row.user_sub === profile.id ? " · você" : ""}
                  </strong>
                  <span
                    className="muted"
                    style={{ color: "var(--muted)", fontFamily: "inherit" }}
                  >
                    {formatWhen(row.created_at)}
                  </span>
                </div>
                <p>{row.body}</p>
              </li>
            ))}
          </ul>
        )}
        <CommentForm tmdbId={tmdbId} />
      </div>
    </div>
  );
}
