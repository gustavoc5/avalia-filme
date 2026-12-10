import { clientKey, rateLimit } from "@/lib/rate-limit";
import { searchMovies } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await rateLimit(clientKey(request, "tmdb-search"), 30, 60_000);
  if (!limited.ok) {
    return Response.json(
      { error: "muitas buscas; espere um pouco" },
      {
        status: 429,
        headers: { "retry-after": String(limited.retryAfterSec) },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const year = searchParams.get("year") ?? "";
  const moviesOnlyRaw = searchParams.get("movies_only");
  const moviesOnly =
    moviesOnlyRaw == null ? true : moviesOnlyRaw !== "0" && moviesOnlyRaw !== "false";
  const { results, sample } = await searchMovies(q, { year, moviesOnly });

  return Response.json(
    { results, sample },
    { headers: { "cache-control": "private, no-store" } },
  );
}
