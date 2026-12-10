import { assertSameSiteMutation } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { profileFromBody } from "@/lib/honor-profile";
import { isProfileId } from "@/lib/profiles";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import type { WishlistRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await rateLimit(
    clientKey(request, "wishlist-get"),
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
  const tmdbIdRaw = searchParams.get("tmdb_id");
  const profileRaw = searchParams.get("profile_id");

  if (tmdbIdRaw != null) {
    const tmdbId = Number(tmdbIdRaw);
    if (!Number.isFinite(tmdbId) || tmdbId <= 0) {
      return Response.json({ error: "tmdb_id inválido" }, { status: 400 });
    }

    if (profileRaw != null) {
      if (!isProfileId(profileRaw)) {
        return Response.json({ error: "perfil inválido" }, { status: 400 });
      }
      const rows = await sql<WishlistRow>(
        `select * from wishlist where tmdb_id = $1 and profile_id = $2 limit 1`,
        [tmdbId, profileRaw],
      );
      return Response.json(
        { item: rows[0] ?? null, items: rows },
        { headers: { "cache-control": "private, no-store" } },
      );
    }

    const rows = await sql<WishlistRow>(
      `select * from wishlist where tmdb_id = $1 order by created_at desc`,
      [tmdbId],
    );
    return Response.json(
      { items: rows },
      { headers: { "cache-control": "private, no-store" } },
    );
  }

  if (profileRaw != null) {
    if (!isProfileId(profileRaw)) {
      return Response.json({ error: "perfil inválido" }, { status: 400 });
    }
    const rows = await sql<WishlistRow>(
      `select * from wishlist where profile_id = $1 order by created_at desc`,
      [profileRaw],
    );
    return Response.json(
      { items: rows },
      { headers: { "cache-control": "private, no-store" } },
    );
  }

  const rows = await sql<WishlistRow>(
    `select * from wishlist order by created_at desc limit 200`,
  );
  return Response.json(
    { items: rows },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const limited = await rateLimit(clientKey(request, "wishlist"), 30, 60_000);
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
  const title = String(body.title ?? "").trim().slice(0, 300);
  const posterPath =
    body.poster_path == null
      ? null
      : String(body.poster_path).trim().slice(0, 200);

  if (!Number.isFinite(tmdbId) || tmdbId <= 0) {
    return Response.json({ error: "filme inválido" }, { status: 400 });
  }
  if (!title) {
    return Response.json({ error: "título obrigatório" }, { status: 400 });
  }
  if (posterPath && !posterPath.startsWith("/")) {
    return Response.json({ error: "pôster inválido" }, { status: 400 });
  }

  const rows = await sql<WishlistRow>(
    `insert into wishlist (profile_id, tmdb_id, title, poster_path)
     values ($1, $2, $3, $4)
     on conflict (profile_id, tmdb_id) do update set
       title = excluded.title,
       poster_path = excluded.poster_path
     returning *`,
    [profile.id, tmdbId, title, posterPath],
  );

  return Response.json(
    { item: rows[0] },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function DELETE(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const limited = await rateLimit(
    clientKey(request, "wishlist-delete"),
    30,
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

  const tmdbId = Number(body.tmdb_id);
  if (!Number.isFinite(tmdbId) || tmdbId <= 0) {
    return Response.json({ error: "filme inválido" }, { status: 400 });
  }

  const rows = await sql<WishlistRow>(
    `delete from wishlist
     where profile_id = $1 and tmdb_id = $2
     returning *`,
    [profile.id, tmdbId],
  );

  return Response.json(
    { removed: rows[0] ?? null },
    { headers: { "cache-control": "private, no-store" } },
  );
}
