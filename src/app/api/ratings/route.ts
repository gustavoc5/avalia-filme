import { assertSameSiteMutation } from "@/lib/csrf";
import { sql } from "@/lib/db";
import {
  normalizeEmotionTags,
  normalizeRewatchWorth,
  normalizeWatchedPrecision,
  packWatchedAt,
  parseWatchedParts,
  type WatchedPrecision,
} from "@/lib/emotions";
import { profileFromBody } from "@/lib/honor-profile";
import { normalizeGenres } from "@/lib/metrics";
import { normalizeWatchedWith } from "@/lib/profiles";
import { notifyRatingActivity } from "@/lib/push";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import type { RatingRow } from "@/lib/types";

function parseWatchedFields(body: Record<string, unknown>): {
  watchedAt: string | null;
  watchedPrecision: WatchedPrecision | null;
  error: string | null;
} {
  const watchedRaw =
    body.watched_at == null || body.watched_at === ""
      ? null
      : String(body.watched_at).trim().slice(0, 10);
  if (body.watched_at != null && body.watched_at !== "" && !watchedRaw) {
    return { watchedAt: null, watchedPrecision: null, error: "data inválida" };
  }
  if (!watchedRaw) {
    return { watchedAt: null, watchedPrecision: null, error: null };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(watchedRaw)) {
    return { watchedAt: null, watchedPrecision: null, error: "data inválida" };
  }

  let precision = normalizeWatchedPrecision(body.watched_precision);
  if (
    body.watched_precision != null &&
    body.watched_precision !== "" &&
    precision == null
  ) {
    return {
      watchedAt: null,
      watchedPrecision: null,
      error: "precisão da data inválida",
    };
  }
  precision ??= "day";

  const parts = parseWatchedParts(watchedRaw, precision);
  if (!parts.year || parts.year < 1888 || parts.year > 2100) {
    return { watchedAt: null, watchedPrecision: null, error: "data inválida" };
  }

  return {
    watchedAt: packWatchedAt(
      precision,
      parts.year,
      parts.month || 1,
      parts.day || 1,
    ),
    watchedPrecision: precision,
    error: null,
  };
}

export async function GET(request: Request) {
  const limited = await rateLimit(clientKey(request, "ratings-get"), 60, 60_000);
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
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const limited = await rateLimit(clientKey(request, "ratings"), 20, 60_000);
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
  const releaseYear =
    body.release_year == null ? null : String(body.release_year).slice(0, 4);
  const rating = Number(body.rating);
  const summaryRaw = body.summary == null ? "" : String(body.summary).trim();
  const summary = summaryRaw.slice(0, 280) || null;
  const genres = normalizeGenres(body.genres);
  const watched = parseWatchedFields(body);
  if (watched.error) {
    return Response.json({ error: watched.error }, { status: 400 });
  }
  const rewatchWorth = normalizeRewatchWorth(body.rewatch_worth);
  if (
    body.rewatch_worth != null &&
    body.rewatch_worth !== "" &&
    rewatchWorth == null
  ) {
    return Response.json({ error: "reassistir inválido" }, { status: 400 });
  }
  const emotionTags = normalizeEmotionTags(body.emotion_tags);
  const watchedWith = normalizeWatchedWith(body.watched_with, profile.id);

  if (!Number.isFinite(tmdbId) || tmdbId <= 0) {
    return Response.json({ error: "filme inválido" }, { status: 400 });
  }
  if (!title) {
    return Response.json({ error: "título obrigatório" }, { status: 400 });
  }
  if (posterPath && !posterPath.startsWith("/")) {
    return Response.json({ error: "pôster inválido" }, { status: 400 });
  }
  if (!Number.isFinite(rating) || rating < 0.5 || rating > 5) {
    return Response.json(
      { error: "nota deve ser entre 0,5 e 5" },
      { status: 400 },
    );
  }
  if (Math.round(rating * 2) !== rating * 2) {
    return Response.json(
      { error: "use meios pontos (ex.: 3,5)" },
      { status: 400 },
    );
  }

  try {
    const rows = await sql<RatingRow>(
      `insert into ratings (
         user_sub, user_name, tmdb_id, title, poster_path, release_year,
         rating, summary, genres, watched_at, watched_precision, rewatch_worth,
         emotion_tags, watched_with, updated_at
       ) values (
         $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::date, $11, $12,
         $13::text[], $14::text[], now()
       )
       on conflict (user_sub, tmdb_id) do update set
         user_name = excluded.user_name,
         title = excluded.title,
         poster_path = excluded.poster_path,
         release_year = excluded.release_year,
         rating = excluded.rating,
         summary = excluded.summary,
         genres = case
           when jsonb_array_length(excluded.genres) > 0 then excluded.genres
           else ratings.genres
         end,
         watched_at = excluded.watched_at,
         watched_precision = excluded.watched_precision,
         rewatch_worth = excluded.rewatch_worth,
         emotion_tags = excluded.emotion_tags,
         watched_with = excluded.watched_with,
         updated_at = now()
       returning *`,
      [
        profile.id,
        profile.name,
        tmdbId,
        title,
        posterPath,
        releaseYear,
        rating,
        summary,
        JSON.stringify(genres),
        watched.watchedAt,
        watched.watchedPrecision,
        rewatchWorth,
        emotionTags,
        watchedWith,
      ],
    );

    const saved = rows[0];
    // Await push on Netlify: fire-and-forget is killed when the response ends.
    if (saved) {
      try {
        await notifyRatingActivity({
          authorId: profile.id,
          authorName: profile.name,
          tmdbId,
          title,
          watchedWith,
          mode: "create",
        });
      } catch (err) {
        console.error("push after rating POST:", err);
      }
    }

    return Response.json(
      { rating: saved },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("ratings POST failed:", message);
    const missingColumn =
      /column .* does not exist/i.test(message) ||
      message.includes("42703");
    return Response.json(
      {
        error: missingColumn
          ? "banco desatualizado; tente de novo em instantes"
          : "não foi possível salvar a nota",
      },
      { status: 500 },
    );
  }
}

async function updateOwnRating(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const limited = await rateLimit(
    clientKey(request, "ratings-patch"),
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

  const ratingIdRaw = body.rating_id;
  const tmdbIdRaw = body.tmdb_id;
  const ratingId =
    ratingIdRaw == null || ratingIdRaw === "" ? null : Number(ratingIdRaw);
  const tmdbId =
    tmdbIdRaw == null || tmdbIdRaw === "" ? null : Number(tmdbIdRaw);

  if (ratingId == null && tmdbId == null) {
    return Response.json(
      { error: "informe rating_id ou tmdb_id" },
      { status: 400 },
    );
  }
  if (ratingId != null && (!Number.isFinite(ratingId) || ratingId <= 0)) {
    return Response.json({ error: "nota inválida" }, { status: 400 });
  }
  if (tmdbId != null && (!Number.isFinite(tmdbId) || tmdbId <= 0)) {
    return Response.json({ error: "filme inválido" }, { status: 400 });
  }

  const rating = Number(body.rating);
  const summaryRaw = body.summary == null ? "" : String(body.summary).trim();
  const summary = summaryRaw.slice(0, 280) || null;
  const watched = parseWatchedFields(body);
  if (watched.error) {
    return Response.json({ error: watched.error }, { status: 400 });
  }
  const rewatchWorth = normalizeRewatchWorth(body.rewatch_worth);
  if (
    body.rewatch_worth != null &&
    body.rewatch_worth !== "" &&
    rewatchWorth == null
  ) {
    return Response.json({ error: "reassistir inválido" }, { status: 400 });
  }
  const emotionTags = normalizeEmotionTags(body.emotion_tags);
  const watchedWith = normalizeWatchedWith(body.watched_with, profile.id);

  if (!Number.isFinite(rating) || rating < 0.5 || rating > 5) {
    return Response.json(
      { error: "nota deve ser entre 0,5 e 5" },
      { status: 400 },
    );
  }
  if (Math.round(rating * 2) !== rating * 2) {
    return Response.json(
      { error: "use meios pontos (ex.: 3,5)" },
      { status: 400 },
    );
  }

  try {
    const rows =
      ratingId != null
        ? await sql<RatingRow>(
            `update ratings set
               rating = $1,
               summary = $2,
               watched_at = $3::date,
               watched_precision = $4,
               rewatch_worth = $5,
               emotion_tags = $6::text[],
               watched_with = $7::text[],
               user_name = $8,
               updated_at = now()
             where id = $9 and user_sub = $10
             returning *`,
            [
              rating,
              summary,
              watched.watchedAt,
              watched.watchedPrecision,
              rewatchWorth,
              emotionTags,
              watchedWith,
              profile.name,
              ratingId,
              profile.id,
            ],
          )
        : await sql<RatingRow>(
            `update ratings set
               rating = $1,
               summary = $2,
               watched_at = $3::date,
               watched_precision = $4,
               rewatch_worth = $5,
               emotion_tags = $6::text[],
               watched_with = $7::text[],
               user_name = $8,
               updated_at = now()
             where tmdb_id = $9 and user_sub = $10
             returning *`,
            [
              rating,
              summary,
              watched.watchedAt,
              watched.watchedPrecision,
              rewatchWorth,
              emotionTags,
              watchedWith,
              profile.name,
              tmdbId,
              profile.id,
            ],
          );

    if (!rows[0]) {
      return Response.json(
        { error: "nota não encontrada ou não é sua" },
        { status: 404 },
      );
    }

    const saved = rows[0];
    try {
      await notifyRatingActivity({
        authorId: profile.id,
        authorName: profile.name,
        tmdbId: Number(saved.tmdb_id),
        title: String(saved.title),
        watchedWith,
        mode: "update",
      });
    } catch (err) {
      console.error("push after rating PATCH:", err);
    }

    return Response.json(
      { rating: saved },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("ratings PATCH failed:", message);
    const missingColumn =
      /column .* does not exist/i.test(message) ||
      message.includes("42703");
    return Response.json(
      {
        error: missingColumn
          ? "banco desatualizado; tente de novo em instantes"
          : "não foi possível atualizar a nota",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  return updateOwnRating(request);
}

export async function PUT(request: Request) {
  return updateOwnRating(request);
}

export async function DELETE(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const limited = await rateLimit(
    clientKey(request, "ratings-delete"),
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

  const ratingIdRaw = body.rating_id;
  const tmdbIdRaw = body.tmdb_id;
  const ratingId =
    ratingIdRaw == null || ratingIdRaw === ""
      ? null
      : Number(ratingIdRaw);
  const tmdbId =
    tmdbIdRaw == null || tmdbIdRaw === "" ? null : Number(tmdbIdRaw);

  if (ratingId != null) {
    if (!Number.isFinite(ratingId) || ratingId <= 0) {
      return Response.json({ error: "nota inválida" }, { status: 400 });
    }
    const rows = await sql<RatingRow>(
      `delete from ratings
       where id = $1 and user_sub = $2
       returning *`,
      [ratingId, profile.id],
    );
    if (!rows[0]) {
      return Response.json(
        { error: "nota não encontrada ou não é sua" },
        { status: 404 },
      );
    }
    return Response.json(
      { removed: rows[0] },
      { headers: { "cache-control": "private, no-store" } },
    );
  }

  if (tmdbId != null) {
    if (!Number.isFinite(tmdbId) || tmdbId <= 0) {
      return Response.json({ error: "filme inválido" }, { status: 400 });
    }
    const rows = await sql<RatingRow>(
      `delete from ratings
       where tmdb_id = $1 and user_sub = $2
       returning *`,
      [tmdbId, profile.id],
    );
    if (!rows[0]) {
      return Response.json(
        { error: "nota não encontrada ou não é sua" },
        { status: 404 },
      );
    }
    return Response.json(
      { removed: rows[0] },
      { headers: { "cache-control": "private, no-store" } },
    );
  }

  return Response.json(
    { error: "informe rating_id ou tmdb_id" },
    { status: 400 },
  );
}
