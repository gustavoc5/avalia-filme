import {
  displayEmotionTags,
  formatWatchedAt,
  rewatchLabel,
  type RewatchWorth,
  type WatchedPrecision,
} from "@/lib/emotions";
import { companionsLabel } from "@/lib/profiles";

type Props = {
  watchedAt?: string | Date | null;
  watchedPrecision?: WatchedPrecision | string | null;
  rewatchWorth?: RewatchWorth | null;
  emotionTags?: string[] | null;
  watchedWith?: string[] | null;
  /** Max emotion chips before "+N". Feed uses a smaller budget. */
  maxTags?: number;
  className?: string;
};

export function RatingExtras({
  watchedAt,
  watchedPrecision = null,
  rewatchWorth,
  emotionTags = [],
  watchedWith = [],
  maxTags = 4,
  className = "",
}: Props) {
  const watched = formatWatchedAt(watchedAt, watchedPrecision);
  const rewatch = rewatchLabel(rewatchWorth);
  const companions = companionsLabel(watchedWith);
  const tags = displayEmotionTags(emotionTags);
  const shown = tags.slice(0, maxTags);
  const more = tags.length - shown.length;

  if (!watched && !rewatch && !companions && shown.length === 0) return null;

  return (
    <div className={`rating-extras${className ? ` ${className}` : ""}`}>
      {watched ? <span className="rating-extras__meta">{watched}</span> : null}
      {companions ? (
        <span className="rating-extras__meta">{companions}</span>
      ) : null}
      {rewatch ? <span className="rating-extras__meta">{rewatch}</span> : null}
      {shown.length > 0 ? (
        <div className="rating-extras__tags">
          {shown.map((tag) => (
            <span key={tag} className="rating-extras__tag">
              {tag}
            </span>
          ))}
          {more > 0 ? (
            <span className="rating-extras__tag rating-extras__tag--more">
              +{more}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
