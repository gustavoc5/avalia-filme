import { getSessionProfile } from "@/lib/profile-session";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { getMovie } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!getSessionProfile(request)) {
    return Response.json({ error: "entre com seu perfil" }, { status: 401 });
  }

  const limited = await rateLimit(clientKey(request, "tmdb-movie"), 30, 60_000);
  if (!limited.ok) {
    return Response.json(
      { error: "muitas consultas; espere um pouco" },
      {
        status: 429,
        headers: { "retry-after": String(limited.retryAfterSec) },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get("id"));
  if (!Number.isFinite(id) || id <= 0) {
    return Response.json({ error: "id inválido" }, { status: 400 });
  }

  const { movie, sample } = await getMovie(id);
  if (!movie) {
    return Response.json({ error: "filme não encontrado" }, { status: 404 });
  }

  return Response.json(
    { movie, sample },
    { headers: { "cache-control": "private, no-store" } },
  );
}
