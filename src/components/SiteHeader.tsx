"use client";

import Link from "next/link";
import { useProfile } from "@/components/ProfileProvider";

export function SiteHeader() {
  const { profile, clearProfile } = useProfile();

  return (
    <header className="site-header">
      <Link href="/" className="brand-mark" aria-label="Movie Box início">
        <span className="brand-mark__box">MB</span>
        <span className="brand-mark__name">Movie Box</span>
      </Link>
      <nav className="site-nav" aria-label="Principal">
        <Link href="/">Feed</Link>
        <Link href="/buscar">Buscar</Link>
        <Link href="/quero-assistir">Quero assistir</Link>
        <Link href="/filmes">Filmes</Link>
        <Link href="/metricas">Métricas</Link>
        {profile ? (
          <Link href={`/perfil/${profile.id}`}>Meu perfil</Link>
        ) : (
          <Link href="/perfil/amanda">Perfis</Link>
        )}
      </nav>
      {profile ? (
        <div className="viewer-chip">
          <span className="viewer-chip__label">você</span>
          <div className="viewer-chip__row">
            <Link
              href={`/perfil/${profile.id}`}
              className="viewer-chip__name viewer-chip__name-link"
              title={`Filmes do ${profile.name}`}
            >
              {profile.name}
            </Link>
            <button
              type="button"
              className="viewer-chip__switch"
              onClick={clearProfile}
              title="Trocar de perfil"
            >
              <span className="viewer-chip__action">trocar</span>
            </button>
          </div>
        </div>
      ) : (
        <p className="viewer-chip viewer-chip--muted">quem é você?</p>
      )}
    </header>
  );
}
