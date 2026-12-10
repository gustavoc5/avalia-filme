import { FilmsPage } from "@/components/FilmsPage";
import { sql } from "@/lib/db";
import type { FilmGroupRow, FilmListItem } from "@/lib/types";

export const dynamic = "force-dynamic";

type WishlistAgg = {
  tmdb_id: number;
  profiles: string[] | null;
};

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((v): v is string => typeof v === "string");
  }
  return [];
}

export default async function FilmesRoute() {
  const [rows, wishlistRows] = await Promise.all([
    sql<FilmGroupRow>(
      `select
         tmdb_id,
         max(title) as title,
         max(poster_path) as poster_path,
         max(release_year) as release_year,
         count(*)::int as rating_count,
         avg(rating) as avg_rating,
         max(updated_at) as last_rated_at,
         array_agg(distinct user_sub) as raters
       from ratings
       group by tmdb_id
       order by max(updated_at) desc`,
    ),
    sql<WishlistAgg>(
      `select tmdb_id, array_agg(distinct profile_id) as profiles
       from wishlist
       group by tmdb_id`,
    ),
  ]);

  const wishByTmdb = new Map<number, string[]>();
  for (const row of wishlistRows) {
    wishByTmdb.set(Number(row.tmdb_id), asStringArray(row.profiles));
  }

  const films: FilmListItem[] = rows.map((row) => ({
    tmdb_id: Number(row.tmdb_id),
    title: row.title,
    poster_path: row.poster_path,
    release_year: row.release_year,
    rating_count: Number(row.rating_count) || 0,
    avg_rating: Number(row.avg_rating) || 0,
    last_rated_at:
      typeof row.last_rated_at === "string"
        ? row.last_rated_at
        : row.last_rated_at.toISOString(),
    raters: asStringArray(row.raters),
    wishlist_by: wishByTmdb.get(Number(row.tmdb_id)) ?? [],
  }));

  return <FilmsPage films={films} />;
}
