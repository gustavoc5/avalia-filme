import { sql } from "@/lib/db";
import {
  assertSameSiteMutation,
  getSessionProfile,
  isProfile,
  requireSessionProfile,
} from "@/lib/profile-session";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import type { CommentRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = requireSessionProfile(request);
  if (!isProfile(session)) return session;

  const limited = await rateLimit(
    clientKey(request, "comments-get"),
    60,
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

  const { searchParams } = new URL(request.url);
  const tmdbId = Number(searchParams.get("tmdb_id"));
  if (!Number.isFinite(tmdbId) || tmdbId <= 0) {
    return Response.json({ error: "tmdb_id inválido" }, { status: 400 });
  }

  const rows = await sql<CommentRow>(
    `select * from comments where tmdb_id = $1 order by created_at asc limit 100`,
    [tmdbId],
  );
  return Response.json(
    { comments: rows },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const limited = await rateLimit(clientKey(request, "comments"), 20, 60_000);
  if (!limited.ok) {
    return Response.json(
      { error: "muitas tentativas; espere um pouco" },
      {
        status: 429,
        headers: { "retry-after": String(limited.retryAfterSec) },
      },
    );
  }

  const profile = getSessionProfile(request);
  if (!profile) {
    return Response.json(
      { error: "escolha quem você é" },
      { status: 401 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }

  const tmdbId = Number(body.tmdb_id);
  const text = String(body.body ?? "").trim().slice(0, 500);
  if (!Number.isFinite(tmdbId) || tmdbId <= 0) {
    return Response.json({ error: "filme inválido" }, { status: 400 });
  }
  if (!text) {
    return Response.json({ error: "comentário vazio" }, { status: 400 });
  }

  const rows = await sql<CommentRow>(
    `insert into comments (user_sub, user_name, tmdb_id, body)
     values ($1, $2, $3, $4)
     returning *`,
    [profile.id, profile.name, tmdbId, text],
  );

  return Response.json(
    { comment: rows[0] },
    { status: 201, headers: { "cache-control": "private, no-store" } },
  );
}
