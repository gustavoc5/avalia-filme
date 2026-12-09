import { requireIdentity } from "../../../../cursor/identity";
import { sql } from "@/lib/db";
import type { RatingRow } from "@/lib/types";

export const dynamic = "force-dynamic";

function personName(identity: { kind: string; name: string; email: string }): string {
  if (identity.kind === "key") return identity.name || "API";
  return identity.name?.trim() || identity.email?.trim() || "Membro";
}

export async function GET(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;

  const { searchParams } = new URL(request.url);
  const tmdbId = searchParams.get("tmdb_id");

  if (tmdbId) {
    const id = Number(tmdbId);
    if (!Number.isFinite(id) || id <= 0) {
      return Response.json({ error: "tmdb_id inválido" }, { status: 400 });
    }
    const rows = await sql<RatingRow>(
      `select * from ratings where tmdb_id = $1 order by updated_at desc`,
      [id],
    );
    return Response.json(
      { ratings: rows },
      { headers: { "cache-control": "private, no-store" } },
    );
  }

  const rows = await sql<RatingRow>(
    `select * from ratings order by created_at desc limit 40`,
  );
  return Response.json(
    { ratings: rows },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  if (identity.kind === "key") {
    return Response.json({ error: "somente pessoas" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }

  const tmdbId = Number(body.tmdb_id);
  const title = String(body.title ?? "").trim();
  const posterPath =
    body.poster_path == null ? null : String(body.poster_path);
  const releaseYear =
    body.release_year == null ? null : String(body.release_year).slice(0, 4);
  const rating = Number(body.rating);
  const summaryRaw = body.summary == null ? "" : String(body.summary).trim();
  const summary = summaryRaw.slice(0, 280) || null;

  if (!Number.isFinite(tmdbId) || tmdbId <= 0) {
    return Response.json({ error: "filme inválido" }, { status: 400 });
  }
  if (!title) {
    return Response.json({ error: "título obrigatório" }, { status: 400 });
  }
  if (!Number.isFinite(rating) || rating < 0.5 || rating > 5) {
    return Response.json(
      { error: "nota deve ser entre 0,5 e 5" },
      { status: 400 },
    );
  }
  // Only half-star steps
  if (Math.round(rating * 2) !== rating * 2) {
    return Response.json(
      { error: "use meios pontos (ex.: 3,5)" },
      { status: 400 },
    );
  }

  const name = personName(identity);
  const rows = await sql<RatingRow>(
    `insert into ratings (
       user_sub, user_name, tmdb_id, title, poster_path, release_year, rating, summary, updated_at
     ) values ($1, $2, $3, $4, $5, $6, $7, $8, now())
     on conflict (user_sub, tmdb_id) do update set
       user_name = excluded.user_name,
       title = excluded.title,
       poster_path = excluded.poster_path,
       release_year = excluded.release_year,
       rating = excluded.rating,
       summary = excluded.summary,
       updated_at = now()
     returning *`,
    [identity.sub, name, tmdbId, title, posterPath, releaseYear, rating, summary],
  );

  return Response.json(
    { rating: rows[0] },
    { headers: { "cache-control": "private, no-store" } },
  );
}
