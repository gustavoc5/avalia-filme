import { assertSameSiteMutation } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { profileFromBody } from "@/lib/honor-profile";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import type { CommentRow } from "@/lib/types";

export async function GET(request: Request) {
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

  const tmdbId = Number(body.tmdb_id);
  const text = String(body.body ?? "").trim().slice(0, 500);
  if (!Number.isFinite(tmdbId) || tmdbId <= 0) {
    return Response.json({ error: "filme inválido" }, { status: 400 });
  }
  if (!text) {
    return Response.json({ error: "comentário vazio" }, { status: 400 });
  }

  try {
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
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("comments POST failed:", message);
    return Response.json(
      { error: "não foi possível salvar o comentário" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const limited = await rateLimit(
    clientKey(request, "comments-patch"),
    20,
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

  const commentId = Number(body.comment_id);
  const text = String(body.body ?? "").trim().slice(0, 500);
  if (!Number.isFinite(commentId) || commentId <= 0) {
    return Response.json({ error: "comentário inválido" }, { status: 400 });
  }
  if (!text) {
    return Response.json({ error: "comentário vazio" }, { status: 400 });
  }

  try {
    const rows = await sql<CommentRow>(
      `update comments
       set body = $1, user_name = $2
       where id = $3 and user_sub = $4
       returning *`,
      [text, profile.name, commentId, profile.id],
    );
    if (!rows[0]) {
      return Response.json(
        { error: "comentário não encontrado ou não é seu" },
        { status: 404 },
      );
    }
    return Response.json(
      { comment: rows[0] },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("comments PATCH failed:", message);
    return Response.json(
      { error: "não foi possível atualizar o comentário" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const limited = await rateLimit(
    clientKey(request, "comments-delete"),
    20,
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

  const commentId = Number(body.comment_id);
  if (!Number.isFinite(commentId) || commentId <= 0) {
    return Response.json({ error: "comentário inválido" }, { status: 400 });
  }

  try {
    const rows = await sql<CommentRow>(
      `delete from comments
       where id = $1 and user_sub = $2
       returning *`,
      [commentId, profile.id],
    );
    if (!rows[0]) {
      return Response.json(
        { error: "comentário não encontrado ou não é seu" },
        { status: 404 },
      );
    }
    return Response.json(
      { removed: rows[0] },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("comments DELETE failed:", message);
    return Response.json(
      { error: "não foi possível apagar o comentário" },
      { status: 500 },
    );
  }
}
