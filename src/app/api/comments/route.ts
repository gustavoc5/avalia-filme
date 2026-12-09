import { requireIdentity } from "../../../../cursor/identity";
import { sql } from "@/lib/db";
import type { CommentRow } from "@/lib/types";

export const dynamic = "force-dynamic";

function personName(identity: { kind: string; name: string; email: string }): string {
  if (identity.kind === "key") return identity.name || "API";
  return identity.name?.trim() || identity.email?.trim() || "Membro";
}

export async function GET(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;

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
    [identity.sub, personName(identity), tmdbId, text],
  );

  return Response.json(
    { comment: rows[0] },
    { status: 201, headers: { "cache-control": "private, no-store" } },
  );
}
