import {
  serializeWatchedAt,
  serializeWatchedPrecision,
  type RewatchWorth,
  type WatchedPrecision,
} from "@/lib/emotions";
import { getProfile, PROFILES, type ProfileId } from "@/lib/profiles";
import type { RatingRow } from "@/lib/types";

export const FEED_LAST_SEEN_KEY = "movie-box-feed-last-seen";

export type FeedRating = {
  id: number;
  user_sub: string;
  user_name: string;
  rating: string;
  summary: string | null;
  watched_at: string | null;
  watched_precision: WatchedPrecision | null;
  rewatch_worth: RewatchWorth | null;
  emotion_tags: string[];
  watched_with: string[];
  created_at: string;
};

export type FeedMovieInput = FeedRating & {
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  release_year: string | null;
};

export type PendingRateItem = {
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  release_year: string | null;
  tagged_by: { id: string; name: string }[];
  latest_at: string;
};

export type FeedMovieGroup = {
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  release_year: string | null;
  ratings: FeedRating[];
  latest_at: string;
  latest_summary: string | null;
};

export type FeedPersonFilter = "todos" | ProfileId;

export const FEED_PERSON_FILTERS: { id: FeedPersonFilter; label: string }[] = [
  { id: "todos", label: "Todos" },
  ...PROFILES.map((p) => ({ id: p.id as FeedPersonFilter, label: p.name })),
];

export function serializeFeedRow(row: RatingRow): FeedMovieInput {
  return {
    id: row.id,
    user_sub: row.user_sub,
    user_name: row.user_name,
    rating: String(row.rating),
    summary: row.summary,
    watched_at: serializeWatchedAt(row.watched_at),
    watched_precision: serializeWatchedPrecision(
      row.watched_precision,
      row.watched_at,
    ),
    rewatch_worth: (row.rewatch_worth as RewatchWorth | null) ?? null,
    emotion_tags: Array.isArray(row.emotion_tags) ? row.emotion_tags : [],
    watched_with: Array.isArray(row.watched_with) ? row.watched_with : [],
    created_at:
      typeof row.created_at === "string"
        ? row.created_at
        : row.created_at.toISOString(),
    tmdb_id: row.tmdb_id,
    title: row.title,
    poster_path: row.poster_path,
    release_year: row.release_year,
  };
}

/**
 * Filmes em que alguém marcou o perfil como "viu com" e o perfil ainda não avaliou.
 * `taggedRows` costuma ser o conjunto com watched_with preenchido;
 * `ratedPairs` evita falso positivo se a nota própria não estiver no feed recente.
 */
export function buildPendingToRate(
  taggedRows: FeedMovieInput[],
  profileId: string | null,
  ratedPairs: { user_sub: string; tmdb_id: number }[] = taggedRows,
): PendingRateItem[] {
  if (!profileId) return [];

  const ratedByMe = new Set(
    ratedPairs
      .filter((r) => r.user_sub === profileId)
      .map((r) => r.tmdb_id),
  );

  const map = new Map<number, PendingRateItem>();

  for (const row of taggedRows) {
    if (row.user_sub === profileId) continue;
    if (!row.watched_with.includes(profileId)) continue;
    if (ratedByMe.has(row.tmdb_id)) continue;

    const who = {
      id: row.user_sub,
      name: getProfile(row.user_sub)?.name ?? row.user_name,
    };
    const existing = map.get(row.tmdb_id);
    if (!existing) {
      map.set(row.tmdb_id, {
        tmdb_id: row.tmdb_id,
        title: row.title,
        poster_path: row.poster_path,
        release_year: row.release_year,
        tagged_by: [who],
        latest_at: row.created_at,
      });
      continue;
    }
    if (!existing.tagged_by.some((t) => t.id === who.id)) {
      existing.tagged_by.push(who);
    }
    if (
      new Date(row.created_at).getTime() >
      new Date(existing.latest_at).getTime()
    ) {
      existing.latest_at = row.created_at;
      existing.title = row.title;
      existing.poster_path = row.poster_path;
      existing.release_year = row.release_year;
    }
  }

  return [...map.values()].sort(
    (a, b) =>
      new Date(b.latest_at).getTime() - new Date(a.latest_at).getTime(),
  );
}

/** Group ratings by movie; order groups by most recent activity. */
export function buildFeedGroups(rows: FeedMovieInput[]): FeedMovieGroup[] {
  const order: number[] = [];
  const map = new Map<number, FeedMovieGroup>();
  const profileRank = new Map(PROFILES.map((p, i) => [p.id, i]));

  for (const row of rows) {
    let group = map.get(row.tmdb_id);
    if (!group) {
      group = {
        tmdb_id: row.tmdb_id,
        title: row.title,
        poster_path: row.poster_path,
        release_year: row.release_year,
        ratings: [],
        latest_at: row.created_at,
        latest_summary: row.summary,
      };
      map.set(row.tmdb_id, group);
      order.push(row.tmdb_id);
    }

    group.ratings.push({
      id: row.id,
      user_sub: row.user_sub,
      user_name: row.user_name,
      rating: row.rating,
      summary: row.summary,
      watched_at: row.watched_at,
      watched_precision: row.watched_precision,
      rewatch_worth: row.rewatch_worth,
      emotion_tags: row.emotion_tags,
      watched_with: row.watched_with,
      created_at: row.created_at,
    });

    if (new Date(row.created_at).getTime() > new Date(group.latest_at).getTime()) {
      group.latest_at = row.created_at;
    }
  }

  for (const group of map.values()) {
    group.ratings.sort((a, b) => {
      const ra = profileRank.get(a.user_sub as ProfileId);
      const rb = profileRank.get(b.user_sub as ProfileId);
      if (ra != null && rb != null) return ra - rb;
      if (ra != null) return -1;
      if (rb != null) return 1;
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
    group.ratings = group.ratings.slice(0, 3);

    const newestFirst = [...group.ratings].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
    group.latest_summary =
      newestFirst.find((r) => r.summary)?.summary ?? null;
  }

  return order
    .map((id) => map.get(id)!)
    .sort(
      (a, b) =>
        new Date(b.latest_at).getTime() - new Date(a.latest_at).getTime(),
    );
}

export function filterFeedGroups(
  groups: FeedMovieGroup[],
  person: FeedPersonFilter,
): FeedMovieGroup[] {
  if (person === "todos") return groups;

  return groups
    .map((g) => {
      const ratings = g.ratings.filter((r) => r.user_sub === person);
      if (ratings.length === 0) return null;
      const latest_at = ratings.reduce(
        (max, r) =>
          new Date(r.created_at).getTime() > new Date(max).getTime()
            ? r.created_at
            : max,
        ratings[0].created_at,
      );
      return {
        ...g,
        ratings,
        latest_at,
        latest_summary: ratings.find((r) => r.summary)?.summary ?? null,
      } satisfies FeedMovieGroup;
    })
    .filter((g): g is FeedMovieGroup => g != null)
    .sort(
      (a, b) =>
        new Date(b.latest_at).getTime() - new Date(a.latest_at).getTime(),
    );
}

/** Flat feed: one card per rating, newest first. */
export function filterFeedItems(
  rows: FeedMovieInput[],
  person: FeedPersonFilter,
): FeedMovieInput[] {
  const filtered =
    person === "todos"
      ? rows
      : rows.filter((r) => r.user_sub === person);
  return [...filtered].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export function isFeedItemNew(
  group: FeedMovieGroup,
  lastSeenMs: number | null,
  viewerSub: string | null,
): boolean {
  if (lastSeenMs == null) return false;
  return group.ratings.some((r) => {
    if (viewerSub && r.user_sub === viewerSub) return false;
    return new Date(r.created_at).getTime() > lastSeenMs;
  });
}

export function isFeedRatingNew(
  item: FeedMovieInput,
  lastSeenMs: number | null,
  viewerSub: string | null,
): boolean {
  if (lastSeenMs == null) return false;
  if (viewerSub && item.user_sub === viewerSub) return false;
  return new Date(item.created_at).getTime() > lastSeenMs;
}

export function readLastSeen(profileId: string | null): number | null {
  if (typeof window === "undefined") return null;
  try {
    const key = profileId
      ? `${FEED_LAST_SEEN_KEY}:${profileId}`
      : FEED_LAST_SEEN_KEY;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export function writeLastSeen(
  profileId: string | null,
  when = Date.now(),
): void {
  if (typeof window === "undefined") return;
  try {
    const key = profileId
      ? `${FEED_LAST_SEEN_KEY}:${profileId}`
      : FEED_LAST_SEEN_KEY;
    window.localStorage.setItem(key, String(when));
  } catch {
    // ignore
  }
}
