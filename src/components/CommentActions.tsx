"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { useProfile } from "@/components/ProfileProvider";

type Props = {
  commentId: number;
  ownerSub: string;
  body: string;
};

export function CommentActions({ commentId, ownerSub, body }: Props) {
  const router = useRouter();
  const { profile } = useProfile();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(body);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  if (!profile || profile.id !== ownerSub) {
    return <p>{body}</p>;
  }

  function onSave(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    const next = text.trim();
    if (!next) {
      setError("comentário vazio");
      return;
    }
    setError("");
    startTransition(async () => {
      const res = await fetch("/api/comments", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile_id: profile.id,
          comment_id: commentId,
          body: next,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(data.error || "Não foi possível atualizar o comentário.");
        return;
      }
      setEditing(false);
      router.refresh();
    });
  }

  function onDelete() {
    if (!profile) return;
    const ok = window.confirm("Apagar este comentário?");
    if (!ok) return;
    setError("");
    startTransition(async () => {
      const res = await fetch("/api/comments", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile_id: profile.id,
          comment_id: commentId,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(data.error || "Não foi possível apagar o comentário.");
        return;
      }
      router.refresh();
    });
  }

  if (editing) {
    return (
      <form className="comment-edit" onSubmit={onSave}>
        <textarea
          rows={3}
          maxLength={500}
          value={text}
          onChange={(e) => setText(e.target.value)}
          required
          disabled={pending}
          aria-label="Editar comentário"
        />
        <div className="comment-actions">
          <button
            type="submit"
            className="btn-edit-ghost"
            disabled={pending || !text.trim()}
          >
            {pending ? "Salvando…" : "Salvar"}
          </button>
          <button
            type="button"
            className="btn-danger-ghost"
            disabled={pending}
            onClick={() => {
              setText(body);
              setEditing(false);
              setError("");
            }}
          >
            Cancelar
          </button>
        </div>
        {error ? <p className="form-error">{error}</p> : null}
      </form>
    );
  }

  return (
    <>
      <p>{body}</p>
      <div className="comment-actions">
        <button
          type="button"
          className="btn-edit-ghost"
          onClick={() => {
            setText(body);
            setEditing(true);
            setError("");
          }}
          disabled={pending}
        >
          Editar
        </button>
        <button
          type="button"
          className="btn-danger-ghost"
          onClick={onDelete}
          disabled={pending}
        >
          {pending ? "Apagando…" : "Apagar"}
        </button>
      </div>
      {error ? <p className="form-error">{error}</p> : null}
    </>
  );
}
