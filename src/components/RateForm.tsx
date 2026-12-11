"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { StarRating } from "@/components/StarRating";
import { WatchedAtField } from "@/components/WatchedAtField";
import { useProfile } from "@/components/ProfileProvider";
import {
  EMOTION_TAGS,
  REWATCH_OPTIONS,
  serializeWatchedPrecision,
  type RewatchWorth,
  type WatchedPrecision,
} from "@/lib/emotions";
import { PROFILES, type ProfileId } from "@/lib/profiles";
import { pushSearchHistory } from "@/lib/search-history";

type Props = {
  tmdbId: number;
  title: string;
  posterPath: string | null;
  releaseYear: string;
  genres?: { id?: number; name: string }[];
  /** When set, form updates the existing own rating via PATCH. */
  ratingId?: number | null;
  initialRating?: number;
  initialSummary?: string;
  initialWatchedAt?: string | null;
  initialWatchedPrecision?: WatchedPrecision | null;
  initialRewatchWorth?: RewatchWorth | null;
  initialEmotionTags?: string[];
  initialWatchedWith?: ProfileId[];
  /** Scroll target after a successful save (defaults to #notas). */
  successScrollId?: string;
  /** Called after a successful save (e.g. collapse the form). */
  onSaved?: () => void;
};

export function RateForm({
  tmdbId,
  title,
  posterPath,
  releaseYear,
  genres = [],
  ratingId = null,
  initialRating = 0,
  initialSummary = "",
  initialWatchedAt = "",
  initialWatchedPrecision = null,
  initialRewatchWorth = null,
  initialEmotionTags = [],
  initialWatchedWith = [],
  successScrollId = "notas",
  onSaved,
}: Props) {
  const router = useRouter();
  const { profile } = useProfile();
  const editing = ratingId != null && ratingId > 0;
  const [rating, setRating] = useState(initialRating);
  const [summary, setSummary] = useState(initialSummary);
  const [watchedAt, setWatchedAt] = useState(initialWatchedAt ?? "");
  const [watchedPrecision, setWatchedPrecision] = useState<WatchedPrecision | null>(
    serializeWatchedPrecision(initialWatchedPrecision, initialWatchedAt),
  );
  const [rewatchWorth, setRewatchWorth] = useState<RewatchWorth | "">(
    initialRewatchWorth ?? "",
  );
  const [emotionTags, setEmotionTags] = useState<string[]>(initialEmotionTags);
  const [watchedWith, setWatchedWith] = useState<ProfileId[]>(initialWatchedWith);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const companionOptions = PROFILES.filter((p) => p.id !== profile?.id);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash !== "#avaliar") return;
    const el = document.getElementById("avaliar");
    if (!el) return;
    window.requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, []);

  function toggleEmotion(tag: string) {
    setEmotionTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  }

  function toggleCompanion(id: ProfileId) {
    setWatchedWith((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile) {
      setError("Escolha quem você é antes de salvar.");
      return;
    }
    if (!(rating >= 0.5)) {
      setError("Escolha uma nota.");
      return;
    }
    setError("");
    setMessage("");
    startTransition(async () => {
      const payload = editing
        ? {
            profile_id: profile.id,
            rating_id: ratingId,
            tmdb_id: tmdbId,
            rating,
            summary,
            watched_at: watchedAt || null,
            watched_precision: watchedAt ? watchedPrecision : null,
            rewatch_worth: rewatchWorth || null,
            emotion_tags: emotionTags,
            watched_with: watchedWith,
          }
        : {
            profile_id: profile.id,
            tmdb_id: tmdbId,
            title,
            poster_path: posterPath,
            release_year: releaseYear,
            rating,
            summary,
            genres,
            watched_at: watchedAt || null,
            watched_precision: watchedAt ? watchedPrecision : null,
            rewatch_worth: rewatchWorth || null,
            emotion_tags: emotionTags,
            watched_with: watchedWith,
          };

      const res = await fetch("/api/ratings", {
        method: editing ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(
          data.error ||
            (res.status >= 500
              ? editing
                ? "Falha no servidor ao atualizar a nota."
                : "Falha no servidor ao salvar a nota."
              : editing
                ? "Não foi possível atualizar a nota."
                : "Não foi possível salvar a nota."),
        );
        return;
      }
      if (!editing) {
        pushSearchHistory({
          id: tmdbId,
          title,
          poster_path: posterPath,
          release_date: releaseYear ? `${releaseYear}-01-01` : "",
        });
      }
      setMessage(editing ? "Nota atualizada." : "Nota salva.");
      if (typeof window !== "undefined") {
        const { pathname, search } = window.location;
        if (window.location.hash === "#avaliar") {
          window.history.replaceState(null, "", `${pathname}${search}`);
        }
      }
      onSaved?.();
      router.refresh();
      window.requestAnimationFrame(() => {
        const target =
          document.getElementById(successScrollId) ??
          document.querySelector(".compare-block");
        target?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  return (
    <form id="avaliar" className="rate-form" onSubmit={onSubmit}>
      <h2>
        {editing ? "Editar sua nota" : "Sua nota"}
        {profile ? ` · ${profile.name}` : ""}
      </h2>
      {editing ? (
        <p className="rate-form__hint muted">
          Altere estrelas, data, companhia, reassistir, emoções ou resumo e
          salve.
        </p>
      ) : null}
      <StarRating value={rating} onChange={setRating} />
      <p className="rate-form__value" aria-live="polite">
        {rating >= 0.5
          ? `${rating % 1 === 0 ? rating.toFixed(0) : rating.toFixed(1)} de 5`
          : "Escolha uma nota"}
      </p>

      <WatchedAtField
        value={watchedAt}
        precision={watchedPrecision}
        releaseYear={releaseYear}
        onChange={({ date, precision }) => {
          setWatchedAt(date);
          setWatchedPrecision(precision);
        }}
      />

      {profile && companionOptions.length > 0 ? (
        <fieldset className="rate-form__fieldset">
          <legend>Viu com alguém?</legend>
          <div
            className="rate-form__companions"
            role="group"
            aria-label="Com quem assistiu"
          >
            {companionOptions.map((p) => {
              const on = watchedWith.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`rate-chip${on ? " is-active" : ""}`}
                  aria-pressed={on}
                  onClick={() => toggleCompanion(p.id)}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
          <p className="rate-form__hint muted">
            Quem você marcar vê o filme em A avaliar até registrar a própria
            nota.
          </p>
        </fieldset>
      ) : null}

      <fieldset className="rate-form__fieldset">
        <legend>Vale reassistir?</legend>
        <div className="rate-form__rewatch" role="group" aria-label="Vale reassistir">
          {REWATCH_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`rate-chip${rewatchWorth === opt.id ? " is-active" : ""}`}
              aria-pressed={rewatchWorth === opt.id}
              onClick={() =>
                setRewatchWorth((prev) => (prev === opt.id ? "" : opt.id))
              }
            >
              {opt.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="rate-form__fieldset">
        <legend>Emoções</legend>
        <div className="rate-form__emotions" role="group" aria-label="Tags de emoção">
          {EMOTION_TAGS.map((tag) => {
            const on = emotionTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                className={`rate-chip${on ? " is-active" : ""}`}
                aria-pressed={on}
                onClick={() => toggleEmotion(tag)}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </fieldset>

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
      <button
        type="submit"
        className="btn-primary"
        disabled={pending || !profile || rating < 0.5}
      >
        {pending
          ? editing
            ? "Atualizando…"
            : "Salvando…"
          : editing
            ? "Atualizar nota"
            : "Salvar nota"}
      </button>
      {message ? <p className="form-ok">{message}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
    </form>
  );
}
