import { clientKey, rateLimit } from "@/lib/rate-limit";
import {
  excludeMovieIds,
  getNowPlaying,
  getTrendingWeek,
} from "@/lib/tmdb";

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

  const [nowPlaying, trending] = await Promise.all([
    getNowPlaying(),
    getTrendingWeek(),
  ]);

  const nowIds = nowPlaying.results.map((m) => m.id);
  const popular = excludeMovieIds(trending.results, nowIds, 12);

  return Response.json(
    {
      nowPlaying: nowPlaying.results,
      popular,
      sample: nowPlaying.sample || trending.sample,
    },
    { headers: { "cache-control": "private, max-age=120" } },
  );
}
