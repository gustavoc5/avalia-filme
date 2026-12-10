import { clientKey, rateLimit } from "@/lib/rate-limit";
import { getNowPlaying, getPopular } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await rateLimit(
    clientKey(request, "tmdb-highlights"),
    20,
    60_000,
  );
  if (!limited.ok) {
    return Response.json(
      { error: "muitas buscas; espere um pouco" },
      {
        status: 429,
        headers: { "retry-after": String(limited.retryAfterSec) },
      },
    );
  }

  const [nowPlaying, popular] = await Promise.all([
    getNowPlaying(),
    getPopular(),
  ]);

  return Response.json(
    {
      nowPlaying: nowPlaying.results,
      popular: popular.results,
      sample: nowPlaying.sample || popular.sample,
    },
    { headers: { "cache-control": "private, max-age=120" } },
  );
}
