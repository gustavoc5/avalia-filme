import Link from "next/link";

type Props = {
  viewerName?: string;
  simulated?: boolean;
};

export function SiteHeader({ viewerName, simulated }: Props) {
  return (
    <header className="site-header">
      <Link href="/" className="brand-mark" aria-label="Movie Box início">
        <span className="brand-mark__box">MB</span>
        <span className="brand-mark__name">Movie Box</span>
      </Link>
      <nav className="site-nav" aria-label="Principal">
        <Link href="/">Feed</Link>
        <Link href="/buscar">Buscar</Link>
        <Link href="/filmes">Filmes</Link>
      </nav>
      {viewerName ? (
        <p className="viewer-chip" title={simulated ? "Viewer simulado (dev)" : undefined}>
          <span className="viewer-chip__label">você</span>
          <span className="viewer-chip__name">{viewerName}</span>
        </p>
      ) : (
        <p className="viewer-chip viewer-chip--muted">entre com Cursor</p>
      )}
    </header>
  );
}
