import { assertSameSiteMutation } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { profileFromBody } from "@/lib/honor-profile";
import { normalizeReaction } from "@/lib/likes";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import type { RatingLikeRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await rateLimit(clientKey(request, "likes-get"), 60, 60_000);
  if (!limited.ok) {
    return Response.json(
      { error: "muitas tentativas; espere um pouco" },
      {
        status: 429,
        headers: { "retry-after": String(limited.retryAfterSec) },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const idsRaw = searchParams.get("rating_ids") ?? "";
  const ids = idsRaw
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
    .slice(0, 80);

  if (ids.length === 0) {
    return Response.json(
      { likes: [] },
      { headers: { "cache-control": "private, no-store" } },
    );
  }

  const rows = await sql<RatingLikeRow>(
    `select * from rating_likes
     where rating_id = any($1::bigint[])
     order by created_at asc`,
    [ids],
  );

  return Response.json(
    { likes: rows },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const limited = await rateLimit(clientKey(request, "likes"), 40, 60_000);
  if (!limited.ok) {
    return Response.json(
      { error: "muitas tentativas; espere um pouco" },
      {
        status: 429,
        headers: { "retry-after": String(limited.retryAfterSec) },
      },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }

  const profile = profileFromBody(body);
  if (!profile) {
    return Response.json(
      { error: "escolha quem você é" },
      { status: 401 },
    );
  }

  const ratingId = Number(body.rating_id);
  if (!Number.isFinite(ratingId) || ratingId <= 0) {
    return Response.json({ error: "nota inválida" }, { status: 400 });
  }

  const reaction = normalizeReaction(body.reaction);

  const owners = await sql<{ id: number; user_sub: string }>(
    `select id, user_sub from ratings where id = $1 limit 1`,
    [ratingId],
  );
  const owner = owners[0];
  if (!owner) {
    return Response.json({ error: "nota não encontrada" }, { status: 404 });
  }
  if (owner.user_sub === profile.id) {
    return Response.json(
      { error: "não dá para reagir à própria nota" },
      { status: 400 },
    );
  }

  try {
    const rows = await sql<RatingLikeRow>(
      `insert into rating_likes (rating_id, profile_id, reaction)
       values ($1, $2, $3)
       on conflict (rating_id, profile_id) do update set
         reaction = excluded.reaction,
         created_at = now()
       returning *`,
      [ratingId, profile.id, reaction],
    );

    return Response.json(
      { like: rows[0] },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("likes POST failed:", message);
    return Response.json(
      { error: "não foi possível salvar a reação" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const limited = await rateLimit(
    clientKey(request, "likes-delete"),
    40,
    60_000,
  );
  if (!limited.ok) {
    return Response.json(
      { error: "muitas tentativas; espere um pouco" },
      {
        status: 429,
        headers: { "retry-after": String(limited.retryAfterSec) },
      },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }

  const profile = profileFromBody(body);
  if (!profile) {
    return Response.json(
      { error: "escolha quem você é" },
      { status: 401 },
    );
  }

  const ratingId = Number(body.rating_id);
  if (!Number.isFinite(ratingId) || ratingId <= 0) {
    return Response.json({ error: "nota inválida" }, { status: 400 });
  }

  const rows = await sql<RatingLikeRow>(
    `delete from rating_likes
     where rating_id = $1 and profile_id = $2
     returning *`,
    [ratingId, profile.id],
  );

  return Response.json(
    { removed: rows[0] ?? null },
    { headers: { "cache-control": "private, no-store" } },
  );
}
