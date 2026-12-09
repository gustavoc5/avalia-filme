import { requireIdentity } from "../../../../../cursor/identity";
import { searchMovies } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const { results, sample } = await searchMovies(q);

  return Response.json(
    { results, sample },
    { headers: { "cache-control": "private, no-store" } },
  );
}
