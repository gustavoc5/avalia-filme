export function formatRating(value: string | number): string {
  const n = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(n)) return "-";
  return n % 1 === 0 ? n.toFixed(0) : n.toFixed(1);
}

/** TMDB score is 0–10. Returns null when missing / not useful to show. */
export function formatTmdbScore(
  value: number | null | undefined,
): string | null {
  if (value == null || !Number.isFinite(value) || value <= 0) return null;
  return value % 1 === 0 ? value.toFixed(0) : value.toFixed(1);
}

export function formatWhen(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

/** Relative PT-BR dates for the feed (hoje, ontem, há N dias). */
export function formatRelativeWhen(
  value: string | Date,
  now: Date = new Date(),
): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";

  const startOfDay = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

  const dayDiff = Math.round(
    (startOfDay(now) - startOfDay(d)) / (24 * 60 * 60 * 1000),
  );

  if (dayDiff <= 0) {
    const minutes = Math.max(
      0,
      Math.floor((now.getTime() - d.getTime()) / 60_000),
    );
    if (minutes < 1) return "agora";
    if (minutes < 60) return `há ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    return hours === 1 ? "há 1 hora" : `há ${hours} horas`;
  }
  if (dayDiff === 1) return "ontem";
  if (dayDiff < 7) return `há ${dayDiff} dias`;
  if (dayDiff < 30) {
    const weeks = Math.floor(dayDiff / 7);
    return weeks === 1 ? "há 1 semana" : `há ${weeks} semanas`;
  }
  if (dayDiff < 365) {
    const months = Math.floor(dayDiff / 30);
    return months === 1 ? "há 1 mês" : `há ${months} meses`;
  }
  const years = Math.floor(dayDiff / 365);
  return years === 1 ? "há 1 ano" : `há ${years} anos`;
}

export function starsLabel(value: string | number): string {
  return `${formatRating(value)}★`;
}
