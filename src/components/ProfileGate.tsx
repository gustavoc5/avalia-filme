"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useProfile } from "@/components/ProfileProvider";
import type { ProfileId } from "@/lib/profiles";

export function ProfileGate({ children }: { children: ReactNode }) {
  const { ready, profile, profiles, demoPins, setProfileId } = useProfile();
  const [selected, setSelected] = useState<ProfileId | null>(null);
  const [pin, setPin] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  if (!ready) {
    return (
      <div className="profile-gate" aria-busy="true">
        <p className="profile-gate__loading">Abrindo Movie Box…</p>
      </div>
    );
  }

  if (!profile) {
    async function onSubmit(e: FormEvent) {
      e.preventDefault();
      if (!selected) {
        setError("Escolha seu nome.");
        return;
      }
      setError("");
      setPending(true);
      try {
        await setProfileId(selected, pin);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Falha ao entrar.");
      } finally {
        setPending(false);
      }
    }

    return (
      <main className="profile-gate">
        <div className="profile-gate__panel">
          <p className="profile-gate__eyebrow">Movie Box</p>
          <h1>Você é quem?</h1>
          <p className="profile-gate__lead">
            Link aberto no celular, sem conta Cursor. Escolha seu nome e digite
            seu PIN do grupo — só quem tem o PIN entra como essa pessoa.
          </p>
          {demoPins ? (
            <p className="sample-banner">
              Modo local: use o PIN <strong>demo</strong> para qualquer nome
            </p>
          ) : null}
          <form className="profile-gate__form" onSubmit={onSubmit}>
            <ul className="profile-picker" role="radiogroup" aria-label="Nome">
              {profiles.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selected === p.id}
                    className={`profile-picker__btn${
                      selected === p.id ? " is-selected" : ""
                    }`}
                    onClick={() => setSelected(p.id)}
                  >
                    <span className="profile-picker__initial">
                      {p.name
                        .split(" ")
                        .map((part) => part[0])
                        .join("")
                        .slice(0, 2)}
                    </span>
                    <span className="profile-picker__name">{p.name}</span>
                  </button>
                </li>
              ))}
            </ul>
            <label htmlFor="profile-pin">Seu PIN</label>
            <input
              id="profile-pin"
              className="profile-gate__pin"
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              enterKeyHint="go"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="PIN pessoal"
              required
            />
            <button
              type="submit"
              className="btn-primary"
              disabled={pending || !selected || !pin}
            >
              {pending ? "Entrando…" : "Entrar"}
            </button>
            {error ? <p className="form-error">{error}</p> : null}
          </form>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
