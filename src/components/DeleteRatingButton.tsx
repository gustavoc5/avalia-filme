"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useProfile } from "@/components/ProfileProvider";

type Props = {
  ratingId: number;
  tmdbId: number;
  ownerSub: string;
};

export function DeleteRatingButton({ ratingId, tmdbId, ownerSub }: Props) {
  const router = useRouter();
  const { profile } = useProfile();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  if (!profile || profile.id !== ownerSub) return null;

  function onDelete() {
    if (!profile) return;
    const ok = window.confirm("Apagar sua nota neste filme?");
    if (!ok) return;
    setError("");
    startTransition(async () => {
      const res = await fetch("/api/ratings", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile_id: profile.id,
          rating_id: ratingId,
          tmdb_id: tmdbId,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(data.error || "Não foi possível apagar a nota.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <span className="delete-rating">
      <button
        type="button"
        className="btn-danger-ghost"
        onClick={onDelete}
        disabled={pending}
      >
        {pending ? "Apagando…" : "Apagar minha nota"}
      </button>
      {error ? <span className="form-error">{error}</span> : null}
    </span>
  );
}
