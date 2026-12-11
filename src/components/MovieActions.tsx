"use client";

import Link from "next/link";
import { CommentForm } from "@/components/CommentForm";
import { DeleteRatingButton } from "@/components/DeleteRatingButton";
import { EditRatingButton } from "@/components/EditRatingButton";
import { EmptyState } from "@/components/EmptyState";
import { RateForm } from "@/components/RateForm";
import { RatingExtras } from "@/components/RatingExtras";
import { WishlistButton } from "@/components/WishlistButton";
import { useProfile } from "@/components/ProfileProvider";
import {
  serializeWatchedAt,
  serializeWatchedPrecision,
  type RewatchWorth,
} from "@/lib/emotions";
import { formatWhen, starsLabel } from "@/lib/format";
import { getProfile, PROFILES, type ProfileId } from "@/lib/profiles";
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

  const byProfile = new Map(ratings.map((r) => [r.user_sub, r]));
  const ordered = PROFILES.map((p) => ({
    profile: p,
    rating: byProfile.get(p.id) ?? null,
  }));
  const extras = ratings.filter(
    (r) => !PROFILES.some((p) => p.id === (r.user_sub as ProfileId)),
  );

  return (
    <div className="movie-screen">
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

      <section className="compare-block" aria-label="Notas do grupo">
        <div className="section__head">
          <div>
            <h2>Notas lado a lado</h2>
            <p>Nota, emoções, data e comentários na mesma tela</p>
          </div>
        </div>

        {ratings.length === 0 ? (
          <EmptyState title="Nenhuma nota ainda">
            Seja o primeiro do grupo a avaliar este filme.
          </EmptyState>
        ) : (
          <div className="compare-grid">
            {ordered.map(({ profile: p, rating: row }) => (
              <article
                key={p.id}
                className={`compare-card${row ? "" : " compare-card--empty"}`}
              >
                <header className="compare-card__head">
                  <Link href={`/perfil/${p.id}`} className="compare-card__who">
                    {p.name}
                    {profile && p.id === profile.id ? " · você" : ""}
                  </Link>
                  {row ? (
                    <span className="compare-card__stars">
                      {starsLabel(row.rating)}
                    </span>
                  ) : (
                    <span className="compare-card__missing">sem nota</span>
                  )}
                </header>

                {row ? (
                  <>
                    {row.summary ? (
                      <p className="compare-card__summary">{row.summary}</p>
                    ) : (
                      <p className="compare-card__summary muted">Sem resumo.</p>
                    )}
                    <RatingExtras
                      watchedAt={row.watched_at}
                      watchedPrecision={row.watched_precision}
                      rewatchWorth={row.rewatch_worth as RewatchWorth | null}
                      emotionTags={row.emotion_tags}
                      maxTags={6}
                    />
                    <p className="muted compare-card__when">
                      {formatWhen(row.updated_at)}
                    </p>
                    <div className="rating-own-actions">
                      <EditRatingButton ownerSub={row.user_sub} />
                      <DeleteRatingButton
                        ratingId={row.id}
                        tmdbId={tmdbId}
                        ownerSub={row.user_sub}
                      />
                    </div>
                  </>
                ) : (
                  <p className="muted compare-card__placeholder">
                    Ainda não avaliou.
                  </p>
                )}
              </article>
            ))}

            {extras.map((row) => (
              <article key={row.id} className="compare-card">
                <header className="compare-card__head">
                  <strong className="compare-card__who">{row.user_name}</strong>
                  <span className="compare-card__stars">
                    {starsLabel(row.rating)}
                  </span>
                </header>
                {row.summary ? (
                  <p className="compare-card__summary">{row.summary}</p>
                ) : null}
                <RatingExtras
                  watchedAt={row.watched_at}
                  watchedPrecision={row.watched_precision}
                  rewatchWorth={row.rewatch_worth as RewatchWorth | null}
                  emotionTags={row.emotion_tags}
                  maxTags={6}
                />
                <p className="muted compare-card__when">
                  {formatWhen(row.updated_at)}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="movie-screen__comments" aria-label="Comentários">
        <h2>Comentários</h2>
        {comments.length === 0 ? (
          <EmptyState title="Sem comentários">
            Deixe uma frase curta sobre o filme abaixo.
          </EmptyState>
        ) : (
          <ul className="comment-list">
            {comments.map((row) => (
              <li key={row.id}>
                <div className="comment-list__top">
                  <strong>
                    {getProfile(row.user_sub) ? (
                      <Link href={`/perfil/${row.user_sub}`}>
                        {row.user_name}
                      </Link>
                    ) : (
                      row.user_name
                    )}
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
      </section>

      <section className="movie-screen__rate panel-block">
        <RateForm
          key={`rate-${profile?.id ?? "none"}-${mine?.id ?? "new"}`}
          tmdbId={tmdbId}
          title={title}
          posterPath={posterPath}
          releaseYear={releaseYear}
          genres={genres}
          ratingId={mine?.id ?? null}
          initialRating={mine ? Number(mine.rating) : 3}
          initialSummary={mine?.summary ?? ""}
          initialWatchedAt={serializeWatchedAt(mine?.watched_at) ?? ""}
          initialWatchedPrecision={serializeWatchedPrecision(
            mine?.watched_precision,
            mine?.watched_at,
          )}
          initialRewatchWorth={
            (mine?.rewatch_worth as RewatchWorth | null) ?? null
          }
          initialEmotionTags={
            Array.isArray(mine?.emotion_tags) ? mine.emotion_tags : []
          }
        />
      </section>
    </div>
  );
}
