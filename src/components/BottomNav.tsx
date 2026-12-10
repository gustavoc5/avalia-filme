"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Feed", match: (path: string) => path === "/" },
  {
    href: "/buscar",
    label: "Buscar",
    match: (path: string) => path.startsWith("/buscar"),
  },
  {
    href: "/quero-assistir",
    label: "Quero",
    match: (path: string) => path.startsWith("/quero-assistir"),
  },
  {
    href: "/filmes",
    label: "Filmes",
    match: (path: string) => path.startsWith("/filmes"),
  },
  {
    href: "/metricas",
    label: "Métricas",
    match: (path: string) => path.startsWith("/metricas"),
  },
] as const;

export function BottomNav() {
  const pathname = usePathname() || "/";

  return (
    <nav className="bottom-nav" aria-label="Principal mobile">
      {LINKS.map((link) => {
        const active = link.match(pathname);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`bottom-nav__link${active ? " is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <span className="bottom-nav__label">{link.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
