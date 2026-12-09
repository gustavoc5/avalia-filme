import { getProfile, isProfileId } from "@/lib/profiles";
import { verifyProfilePin, usingLocalDemoPins } from "@/lib/profile-pins";
import {
  assertSameSiteMutation,
  getSessionProfile,
  profileCookieHeader,
} from "@/lib/profile-session";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const profile = getSessionProfile(request);
  return Response.json(
    {
      profile,
      demoPins: usingLocalDemoPins(),
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const limited = rateLimit(clientKey(request, "profile"), 10, 60_000);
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

  const pin = String(body.pin ?? "");
  if (!pin) {
    return Response.json({ error: "informe o PIN" }, { status: 400 });
  }

  const pinResult = verifyProfilePin(profile.id, pin);
  if (pinResult === "pins_unset") {
    return Response.json(
      {
        error:
          "PINs do grupo ainda não configurados (secret MOVIE_BOX_PROFILE_PINS)",
      },
      { status: 503 },
    );
  }
  if (pinResult !== "ok") {
    return Response.json({ error: "PIN incorreto" }, { status: 401 });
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
