"use client";

import { useState, useTransition, type MouseEvent } from "react";
import { useProfile } from "@/components/ProfileProvider";
import { getProfile } from "@/lib/profiles";

export type LikeState = {
  rating_id: number;
  count: number;
  liked: boolean;
  by: { profile_id: string }[];
};

type Props = {
  ratingId: number;
  ownerSub: string;
  initial: LikeState | null;
};

export function FeedReaction({ ratingId, ownerSub, initial }: Props) {
  const { ready, profile } = useProfile();
  const [state, setState] = useState<LikeState>(
    initial ?? { rating_id: ratingId, count: 0, liked: false, by: [] },
  );
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const isOwn = profile?.id === ownerSub;

  if (isOwn) {
    if (state.count === 0) return null;
    return (
      <div className="feed-react feed-react--readonly" aria-label="Curtidas">
        <span className="feed-react__heart" aria-hidden>
          ♥
        </span>
        <span className="feed-react__count">{state.count}</span>
        <span className="feed-react__who muted">
          {state.by
            .map((b) => getProfile(b.profile_id)?.name ?? b.profile_id)
            .join(", ")}
        </span>
      </div>
    );
  }

  function applyLocal(liked: boolean) {
    setState((prev) => {
      const withoutMe = prev.by.filter((b) => b.profile_id !== profile?.id);
      if (!liked || !profile) {
        return {
          rating_id: ratingId,
          count: withoutMe.length,
          liked: false,
          by: withoutMe,
        };
      }
      const by = [...withoutMe, { profile_id: profile.id }];
      return {
        rating_id: ratingId,
        count: by.length,
        liked: true,
        by,
      };
    });
  }

  function onToggle(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!profile) {
      setError("Escolha quem você é antes.");
      return;
    }
    setError("");

    const nextLiked = !state.liked;
    const prev = state;
    applyLocal(nextLiked);

    startTransition(async () => {
      const res = await fetch("/api/likes", {
        method: nextLiked ? "POST" : "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile_id: profile.id,
          rating_id: ratingId,
          reaction: "curti",
        }),
      });
      if (!res.ok) {
        setState(prev);
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(data.error || "Não foi possível curtir.");
      }
    });
  }

  return (
    <div className="feed-react">
      <button
        type="button"
        className={`feed-react__heart-btn${state.liked ? " is-active" : ""}`}
        disabled={!ready || pending}
        aria-pressed={state.liked}
        aria-label={state.liked ? "Descurtir" : "Curtir"}
        onClick={onToggle}
      >
        <span aria-hidden>♥</span>
        {state.count > 0 ? (
          <span className="feed-react__count">{state.count}</span>
        ) : null}
      </button>

      {state.by.length > 0 ? (
        <p className="feed-react__who muted">
          {state.by
            .map((b) => getProfile(b.profile_id)?.name ?? b.profile_id)
            .join(", ")}
        </p>
      ) : null}
      {error ? <p className="form-error feed-react__error">{error}</p> : null}
    </div>
  );
}
