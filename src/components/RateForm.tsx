"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { StarRating } from "@/components/StarRating";
import { useProfile } from "@/components/ProfileProvider";
import { pushSearchHistory } from "@/lib/search-history";

type Props = {
  tmdbId: number;
  title: string;
  posterPath: string | null;
  releaseYear: string;
  genres?: { id?: number; name: string }[];
  initialRating?: number;
  initialSummary?: string;
};

export function RateForm({
  tmdbId,
  title,
  posterPath,
  releaseYear,
  genres = [],
  initialRating = 0,
  initialSummary = "",
}: Props) {
  const router = useRouter();
  const { profile } = useProfile();
  const [rating, setRating] = useState(initialRating || 3);
  const [summary, setSummary] = useState(initialSummary);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash !== "#avaliar") return;
    const el = document.getElementById("avaliar");
    if (!el) return;
    window.requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile) {
      setError("Escolha quem você é antes de salvar.");
      return;
    }
    setError("");
    setMessage("");
    startTransition(async () => {
      const res = await fetch("/api/ratings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile_id: profile.id,
          tmdb_id: tmdbId,
          title,
          poster_path: posterPath,
          release_year: releaseYear,
          rating,
          summary,
          genres,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Não foi possível salvar a nota.");
        return;
      }
      pushSearchHistory({
        id: tmdbId,
        title,
        poster_path: posterPath,
        release_date: releaseYear ? `${releaseYear}-01-01` : "",
      });
      setMessage("Nota salva.");
      router.refresh();
    });
  }

  return (
    <form id="avaliar" className="rate-form" onSubmit={onSubmit}>
      <h2>Sua nota{profile ? ` · ${profile.name}` : ""}</h2>
      <StarRating value={rating} onChange={setRating} />
      <p className="rate-form__value" aria-live="polite">
        {rating % 1 === 0 ? rating.toFixed(0) : rating.toFixed(1)} de 5
      </p>
      <label htmlFor="summary">Resumo curto (opcional)</label>
      <textarea
        id="summary"
        maxLength={280}
        rows={3}
        value={summary}
        onChange={(e) => setSummary(e.target.value)}
        placeholder="Uma frase sobre o filme…"
        enterKeyHint="done"
        autoComplete="off"
      />
      <button type="submit" className="btn-primary" disabled={pending || !profile}>
        {pending ? "Salvando…" : "Salvar nota"}
      </button>
      {message ? <p className="form-ok">{message}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
    </form>
  );
}
