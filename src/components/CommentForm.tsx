"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { useProfile } from "@/components/ProfileProvider";

type Props = {
  tmdbId: number;
};

export function CommentForm({ tmdbId }: Props) {
  const router = useRouter();
  const { profile } = useProfile();
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile) {
      setError("Escolha quem você é antes de comentar.");
      return;
    }
    setError("");
    startTransition(async () => {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile_id: profile.id,
          tmdb_id: tmdbId,
          body,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Não foi possível comentar.");
        return;
      }
      setBody("");
      router.refresh();
    });
  }

  return (
    <form className="comment-form" onSubmit={onSubmit}>
      <label htmlFor="comment-body">
        Comentário{profile ? ` · ${profile.name}` : ""}
      </label>
      <textarea
        id="comment-body"
        rows={3}
        maxLength={500}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="O que o grupo precisa saber…"
        required
        enterKeyHint="send"
        autoComplete="off"
      />
      <button
        type="submit"
        className="btn-secondary"
        disabled={pending || !body.trim() || !profile}
      >
        {pending ? "Enviando…" : "Comentar"}
      </button>
      {error ? <p className="form-error">{error}</p> : null}
    </form>
  );
}
