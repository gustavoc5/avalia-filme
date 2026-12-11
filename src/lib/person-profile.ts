import { sql } from "@/lib/db";
import {
  serializeWatchedPrecision,
  type WatchedPrecision,
} from "@/lib/emotions";
import { getProfile, type ProfileId } from "@/lib/profiles";
import type { RatingRow } from "@/lib/types";

export type PersonFilm = {
  id: number;
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  release_year: string | null;
  rating: number;
  summary: string | null;
  watched_at: string | null;
  watched_precision: WatchedPrecision | null;
  rewatch_worth: string | null;
  emotion_tags: string[];
  updated_at: string;
};

export type EmotionStat = {
  tag: string;
  count: number;
};

export type PersonProfileStats = {
  profileId: ProfileId;
  name: string;
  filmCount: number;
  avgRating: number | null;
  films: PersonFilm[];
  topEmotions: EmotionStat[];
};

function serializeDate(value: string | Date | null | undefined): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "string") return value.slice(0, 10);
  if (Number.isNaN(value.getTime())) return null;
  return value.toISOString().slice(0, 10);
}

export async function loadPersonProfile(
  profileId: ProfileId,
): Promise<PersonProfileStats | null> {
  const profile = getProfile(profileId);
  if (!profile) return null;

  const rows = await sql<RatingRow>(
    `select * from ratings
     where user_sub = $1
     order by updated_at desc
     limit 200`,
    [profileId],
  );

  const films: PersonFilm[] = rows.map((row) => ({
    id: row.id,
    tmdb_id: row.tmdb_id,
    title: row.title,
    poster_path: row.poster_path,
    release_year: row.release_year,
    rating: Number(row.rating),
    summary: row.summary,
    watched_at: serializeDate(row.watched_at),
    watched_precision: serializeWatchedPrecision(
      row.watched_precision,
      row.watched_at,
    ),
    rewatch_worth: row.rewatch_worth ?? null,
    emotion_tags: Array.isArray(row.emotion_tags) ? row.emotion_tags : [],
    updated_at:
      typeof row.updated_at === "string"
        ? row.updated_at
        : row.updated_at.toISOString(),
  }));

  const emotionCounts = new Map<string, number>();
  let sum = 0;
  for (const film of films) {
    sum += film.rating;
    for (const tag of film.emotion_tags) {
      emotionCounts.set(tag, (emotionCounts.get(tag) ?? 0) + 1);
    }
  }

  const topEmotions = [...emotionCounts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "pt-BR"))
    .slice(0, 8);

  return {
    profileId,
    name: profile.name,
    filmCount: films.length,
    avgRating: films.length === 0 ? null : sum / films.length,
    films,
    topEmotions,
  };
}
