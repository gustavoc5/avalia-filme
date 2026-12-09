import { requireIdentity } from "../../../../../cursor/identity";
import { getMovie } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;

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
