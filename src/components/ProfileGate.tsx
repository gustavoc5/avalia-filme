"use client";

import { useState, type ReactNode } from "react";
import { useProfile } from "@/components/ProfileProvider";
import type { ProfileId } from "@/lib/profiles";

export function ProfileGate({ children }: { children: ReactNode }) {
  const { ready, profile, profiles, setProfileId } = useProfile();
  const [pendingId, setPendingId] = useState<ProfileId | null>(null);
  const [error, setError] = useState("");

  if (!ready) {
    return (
      <div className="profile-gate" aria-busy="true">
        <p className="profile-gate__loading">Abrindo Movie Box…</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <main className="profile-gate">
        <div className="profile-gate__panel">
          <p className="profile-gate__eyebrow">Movie Box</p>
          <h1>Você é quem?</h1>
          <p className="profile-gate__lead">
            Sem conta: abra o link no celular, escolha seu nome no grupo. Notas e
            comentários ficam ligados a esse perfil neste aparelho.
          </p>
          <ul className="profile-picker">
            {profiles.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="profile-picker__btn"
                  disabled={pendingId !== null}
                  onClick={() => {
                    setError("");
                    setPendingId(p.id);
                    void setProfileId(p.id)
                      .catch(() =>
                        setError("Não foi possível entrar com esse nome."),
                      )
                      .finally(() => setPendingId(null));
                  }}
                >
                  <span className="profile-picker__initial">
                    {p.name
                      .split(" ")
                      .map((part) => part[0])
                      .join("")
                      .slice(0, 2)}
                  </span>
                  <span className="profile-picker__name">
                    {pendingId === p.id ? "Entrando…" : p.name}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {error ? <p className="form-error">{error}</p> : null}
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
