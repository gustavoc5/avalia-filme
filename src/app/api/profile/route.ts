import { getProfile, isProfileId } from "@/lib/profiles";
import {
  assertSameSiteMutation,
  getSessionProfile,
  profileCookieHeader,
} from "@/lib/profile-session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const profile = getSessionProfile(request);
  return Response.json(
    { profile },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }

  const clear = body.clear === true;
  if (clear) {
    return Response.json(
      { profile: null },
      {
        headers: {
          "cache-control": "private, no-store",
          "set-cookie": profileCookieHeader(null),
        },
      },
    );
  }

  const raw = body.profile_id;
  if (typeof raw !== "string" || !isProfileId(raw)) {
    return Response.json({ error: "perfil inválido" }, { status: 400 });
  }
  const profile = getProfile(raw);
  if (!profile) {
    return Response.json({ error: "perfil inválido" }, { status: 400 });
  }

  return Response.json(
    { profile },
    {
      headers: {
        "cache-control": "private, no-store",
        "set-cookie": profileCookieHeader(profile.id),
      },
    },
  );
}
