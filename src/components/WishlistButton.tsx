"use client";

import { useEffect, useState, useTransition, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { useProfile } from "@/components/ProfileProvider";

type Props = {
  tmdbId: number;
  title: string;
  posterPath: string | null;
  /** Compact control for search rows; default is a full secondary button. */
  compact?: boolean;
  /** Server-known state for the current profile (detail page). */
  initiallySaved?: boolean;
};

export function WishlistButton({
  tmdbId,
  title,
  posterPath,
  compact = false,
  initiallySaved,
}: Props) {
  const router = useRouter();
  const { ready, profile } = useProfile();
  const [saved, setSaved] = useState(Boolean(initiallySaved));
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (initiallySaved !== undefined) {
      setSaved(Boolean(initiallySaved));
    }
  }, [initiallySaved]);

  useEffect(() => {
    if (!ready || !profile || initiallySaved !== undefined) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/wishlist?tmdb_id=${tmdbId}&profile_id=${encodeURIComponent(profile.id)}`,
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { item?: unknown };
        if (!cancelled) setSaved(Boolean(data.item));
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, profile, tmdbId, initiallySaved]);

  function onToggle(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!profile) {
      setError("Escolha quem você é antes.");
      return;
    }
    setError("");
    const next = !saved;
    setSaved(next);
    startTransition(async () => {
      const res = await fetch("/api/wishlist", {
        method: next ? "POST" : "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile_id: profile.id,
          tmdb_id: tmdbId,
          title,
          poster_path: posterPath,
        }),
      });
      if (!res.ok) {
        setSaved(!next);
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(data.error || "Não foi possível atualizar a lista.");
        return;
      }
      router.refresh();
    });
  }

  const label = saved ? "Remover da lista" : "Quero assistir";
  const shortLabel = saved ? "Na lista" : "Quero assistir";

  return (
    <span className={`wishlist-btn-wrap${compact ? " wishlist-btn-wrap--compact" : ""}`}>
      <button
        type="button"
        className={
          compact
            ? `wishlist-chip${saved ? " is-saved" : ""}`
            : `btn-secondary wishlist-btn${saved ? " is-saved" : ""}`
        }
        onClick={onToggle}
        disabled={pending || !ready}
        aria-pressed={saved}
        title={label}
      >
        {pending ? "…" : compact ? shortLabel : label}
      </button>
      {error ? <span className="form-error wishlist-btn__error">{error}</span> : null}
    </span>
  );
}
