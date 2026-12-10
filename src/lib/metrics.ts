import { sql } from "@/lib/db";

export type MetricsPeriod = "semana" | "mes" | "tudo";

export type TopMovieRow = {
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  release_year: string | null;
  rating_count: string | number;
  avg_rating: string | number;
};

export type GenreStatRow = {
  genre_name: string;
  hits: string | number;
};

const PERIOD_SQL: Record<MetricsPeriod, string> = {
  semana: "created_at >= now() - interval '7 days'",
  mes: "created_at >= now() - interval '30 days'",
  tudo: "true",
};

export function parsePeriod(raw: string | undefined | null): MetricsPeriod {
  if (raw === "semana" || raw === "mes" || raw === "tudo") return raw;
  return "tudo";
}

export function periodLabel(period: MetricsPeriod): string {
  if (period === "semana") return "últimos 7 dias";
  if (period === "mes") return "últimos 30 dias";
  return "todo o tempo";
}

/** Trio pequeno: 1 nota já entra no ranking. */
export const TOP_MOVIE_MIN_RATINGS = 1;

export async function periodAverage(
  period: MetricsPeriod,
): Promise<{ avg: number | null; count: number }> {
  const where = PERIOD_SQL[period];
  const rows = await sql<{
    avg: string | number | null;
    count: string | number;
  }>(
    `select avg(rating) as avg, count(*)::int as count
     from ratings
     where ${where}`,
  );
  const row = rows[0];
  if (!row || Number(row.count) === 0) return { avg: null, count: 0 };
  return { avg: Number(row.avg), count: Number(row.count) };
}

export async function topMovies(
  period: MetricsPeriod,
  limit = 15,
): Promise<TopMovieRow[]> {
  const where = PERIOD_SQL[period];
  return sql<TopMovieRow>(
    `select
       tmdb_id,
       max(title) as title,
       max(poster_path) as poster_path,
       max(release_year) as release_year,
       count(*)::int as rating_count,
       avg(rating) as avg_rating
     from ratings
     where ${where}
     group by tmdb_id
     having count(*) >= $1
     order by avg(rating) desc, count(*) desc, max(title) asc
     limit $2`,
    [TOP_MOVIE_MIN_RATINGS, limit],
  );
}

export async function topGenres(
  period: MetricsPeriod,
  limit = 12,
): Promise<GenreStatRow[]> {
  const where = PERIOD_SQL[period].replaceAll("created_at", "r.created_at");
  return sql<GenreStatRow>(
    `select
       trim(g->>'name') as genre_name,
       count(*)::int as hits
     from ratings r
     cross join lateral jsonb_array_elements(coalesce(r.genres, '[]'::jsonb)) as g
     where ${where}
       and jsonb_typeof(coalesce(r.genres, '[]'::jsonb)) = 'array'
       and jsonb_array_length(coalesce(r.genres, '[]'::jsonb)) > 0
       and coalesce(nullif(trim(g->>'name'), ''), '') <> ''
     group by 1
     order by count(*) desc, 1 asc
     limit $1`,
    [limit],
  );
}

export type GenreInput = { id?: number; name: string };

export function normalizeGenres(raw: unknown): GenreInput[] {
  if (!Array.isArray(raw)) return [];
  const out: GenreInput[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const name = String(obj.name ?? "").trim().slice(0, 80);
    if (!name) continue;
    const id = obj.id == null ? undefined : Number(obj.id);
    out.push(Number.isFinite(id) ? { id: id as number, name } : { name });
    if (out.length >= 12) break;
  }
  return out;
}
