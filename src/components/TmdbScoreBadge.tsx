import { formatTmdbScore } from "@/lib/format";

type Props = {
  score: number | null | undefined;
  size?: "sm" | "md";
};

export function TmdbScoreBadge({ score, size = "sm" }: Props) {
  const label = formatTmdbScore(score);
  if (!label) return null;

  return (
    <span
      className={`tmdb-score tmdb-score--${size}`}
      title={`Nota TMDB ${label}`}
      aria-label={`Nota TMDB ${label}`}
    >
      {label}
    </span>
  );
}
