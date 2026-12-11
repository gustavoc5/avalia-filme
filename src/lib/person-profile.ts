import { sql } from "@/lib/db";
import {
  displayEmotionTags,
  serializeWatchedAt,
  serializeWatchedPrecision,
  type WatchedPrecision,
} from "@/lib/emotions";
import {
  isEveryone,
  parsePeriod,
  type MetricsPeriod,
  type MetricsPeople,
} from "@/lib/metrics-shared";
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
  watched_with: string[];
  updated_at: string;
  user_sub: string;
  user_name: string;
};

export type EmotionStat = {
  tag: string;
  count: number;
};

export type PeopleRatingsStats = {
  filmCount: number;
  avgRating: number | null;
  films: PersonFilm[];
  topEmotions: EmotionStat[];
  names: string[];
};

/** @deprecated use loadPeopleRatings */
export type PersonProfileStats = PeopleRatingsStats & {
  profileId: ProfileId;
  name: string;
};

const PERIOD_SQL: Record<MetricsPeriod, string> = {
  semana: "created_at >= now() - interval '7 days'",
  mes: "created_at >= now() - interval '30 days'",
  tudo: "true",
};

export async function loadPeopleRatings(
  people: MetricsPeople,
  period: MetricsPeriod | string = "tudo",
): Promise<PeopleRatingsStats | null> {
  if (isEveryone(people) || people.length === 0) return null;

  const resolved = parsePeriod(period);
  const periodClause = PERIOD_SQL[resolved];
  const names = people
    .map((id) => getProfile(id)?.name)
    .filter((n): n is string => Boolean(n));

  const rows = await sql<RatingRow>(
    `select * from ratings
     where user_sub = any($1::text[])
       and ${periodClause}
     order by updated_at desc
     limit 200`,
    [people],
  );

  const films: PersonFilm[] = rows.map((row) => ({
    id: row.id,
    tmdb_id: row.tmdb_id,
    title: row.title,
    poster_path: row.poster_path,
    release_year: row.release_year,
    rating: Number(row.rating),
    summary: row.summary,
    watched_at: serializeWatchedAt(row.watched_at),
    watched_precision: serializeWatchedPrecision(
      row.watched_precision,
      row.watched_at,
    ),
    rewatch_worth: row.rewatch_worth ?? null,
    emotion_tags: Array.isArray(row.emotion_tags) ? row.emotion_tags : [],
    watched_with: Array.isArray(row.watched_with) ? row.watched_with : [],
    updated_at:
      typeof row.updated_at === "string"
        ? row.updated_at
        : row.updated_at.toISOString(),
    user_sub: row.user_sub,
    user_name: row.user_name,
  }));

  const emotionCounts = new Map<string, number>();
  let sum = 0;
  for (const film of films) {
    sum += film.rating;
    for (const tag of displayEmotionTags(film.emotion_tags)) {
      emotionCounts.set(tag, (emotionCounts.get(tag) ?? 0) + 1);
    }
  }

  const topEmotions = [...emotionCounts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "pt-BR"))
    .slice(0, 8);

  return {
    filmCount: films.length,
    avgRating: films.length === 0 ? null : sum / films.length,
    films,
    topEmotions,
    names,
  };
}

export async function loadPersonProfile(
  profileId: ProfileId,
  period: MetricsPeriod | string = "tudo",
): Promise<PersonProfileStats | null> {
  const profile = getProfile(profileId);
  if (!profile) return null;
  const stats = await loadPeopleRatings([profileId], period);
  if (!stats) return null;
  return {
    ...stats,
    profileId,
    name: profile.name,
  };
}
