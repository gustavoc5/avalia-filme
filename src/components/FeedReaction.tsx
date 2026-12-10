"use client";

import { useState, useTransition, type MouseEvent } from "react";
import { useProfile } from "@/components/ProfileProvider";
import { REACTIONS, type ReactionId } from "@/lib/likes";
import { getProfile } from "@/lib/profiles";

export type LikeState = {
  rating_id: number;
  count: number;
  my_reaction: ReactionId | null;
  by: { profile_id: string; reaction: string }[];
};

type Props = {
  ratingId: number;
  ownerSub: string;
  initial: LikeState | null;
  /** Optional name of whose rating this reacts to (multi-score cards). */
  targetName?: string | null;
};

export function FeedReaction({
  ratingId,
  ownerSub,
  initial,
  targetName = null,
}: Props) {
  const { ready, profile } = useProfile();
  const [state, setState] = useState<LikeState>(
    initial ?? { rating_id: ratingId, count: 0, my_reaction: null, by: [] },
  );
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const who =
    targetName?.trim() ||
    getProfile(ownerSub)?.name ||
    null;

  if (profile?.id === ownerSub) {
    if (state.count === 0) return null;
    return (
      <div className="feed-react feed-react--readonly" aria-label="Reações">
        <span className="feed-react__count">
          {state.count} {state.count === 1 ? "reação" : "reações"}
        </span>
        <span className="feed-react__who muted">
          {state.by
            .map((b) => getProfile(b.profile_id)?.name ?? b.profile_id)
            .join(", ")}
        </span>
      </div>
    );
  }

  function applyLocal(reaction: ReactionId | null) {
    setState((prev) => {
      const withoutMe = prev.by.filter((b) => b.profile_id !== profile?.id);
      if (!reaction || !profile) {
        return {
          rating_id: ratingId,
          count: withoutMe.length,
          my_reaction: null,
          by: withoutMe,
        };
      }
      const by = [
        ...withoutMe,
        { profile_id: profile.id, reaction },
      ];
      return {
        rating_id: ratingId,
        count: by.length,
        my_reaction: reaction,
        by,
      };
    });
  }

  function onReact(reaction: ReactionId, e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!profile) {
      setError("Escolha quem você é antes.");
      return;
    }
    setError("");
    setOpen(false);

    const togglingOff = state.my_reaction === reaction;
    const prev = state;
    applyLocal(togglingOff ? null : reaction);

    startTransition(async () => {
      const res = await fetch("/api/likes", {
        method: togglingOff ? "DELETE" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile_id: profile.id,
          rating_id: ratingId,
          reaction,
        }),
      });
      if (!res.ok) {
        setState(prev);
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(data.error || "Não foi possível reagir.");
      }
    });
  }

  const active = state.my_reaction;
  const activeMeta = REACTIONS.find((r) => r.id === active);

  const buttonLabel = activeMeta
    ? `${activeMeta.short} ${activeMeta.label}`
    : who
      ? `Reagir · ${who}`
      : "Reagir";

  return (
    <div className="feed-react">
      <div className="feed-react__row">
        <button
          type="button"
          className={`feed-react__btn${active ? " is-active" : ""}`}
          disabled={!ready || pending}
          aria-pressed={Boolean(active)}
          aria-label={
            who
              ? activeMeta
                ? `${activeMeta.label} na nota de ${who}`
                : `Reagir à nota de ${who}`
              : activeMeta
                ? activeMeta.label
                : "Reagir"
          }
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (active) {
              onReact(active, e);
              return;
            }
            setOpen((v) => !v);
          }}
        >
          {buttonLabel}
        </button>
        {state.count > 0 ? (
          <span className="feed-react__count">
            {state.count}
          </span>
        ) : null}
      </div>

      {open ? (
        <div className="feed-react__menu" role="menu">
          {REACTIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              role="menuitem"
              className={`feed-react__option${
                active === r.id ? " is-active" : ""
              }`}
              disabled={pending}
              onClick={(e) => onReact(r.id, e)}
            >
              <span aria-hidden>{r.short}</span> {r.label}
            </button>
          ))}
        </div>
      ) : null}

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
