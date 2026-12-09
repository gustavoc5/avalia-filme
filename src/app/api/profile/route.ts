import { getProfile, isProfileId } from "@/lib/profiles";
import {
  pinMapStatus,
  verifyProfilePin,
  usingLocalDemoPins,
} from "@/lib/profile-pins";
import {
  assertSameSiteMutation,
  getSessionProfile,
  profileCookieHeader,
  signingKey,
} from "@/lib/profile-session";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const profile = getSessionProfile(request);
  const pins = pinMapStatus();
  return Response.json(
    {
      profile,
      demoPins: usingLocalDemoPins(),
      pinsConfigured: pins.configured && pins.parsedCount > 0,
      // Diagnóstico sem revelar o valor do secret.
      pinsDiag: {
        present: pins.configured,
        parsed: pins.parsedCount,
        len: pins.envLen,
        hasAmanda: pins.hasAmandaToken,
        hasEquals: pins.hasEquals,
      },
    },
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
    const clearCookie = profileCookieHeader(null);
    return Response.json(
      { profile: null },
      {
        headers: {
          "cache-control": "private, no-store",
          ...(clearCookie ? { "set-cookie": clearCookie } : {}),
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
          "PINs do grupo ainda não configurados (secret MOVIE_BOX_PROFILE_PINS). Em Secrets, salva e usa Apply.",
      },
      { status: 503 },
    );
  }
  if (pinResult === "pins_malformed") {
    const pins = pinMapStatus();
    return Response.json(
      {
        error:
          "Secret MOVIE_BOX_PROFILE_PINS chegou, mas não deu para ler os PINs. Salve o secret e aperte Apply no app movie-box (não só em Cloud Agents).",
        pinsDiag: {
          present: pins.configured,
          parsed: pins.parsedCount,
          len: pins.envLen,
          hasAmanda: pins.hasAmandaToken,
          hasEquals: pins.hasEquals,
        },
      },
      { status: 503 },
    );
  }
  if (pinResult === "pin_too_short") {
    return Response.json(
      { error: "PIN do grupo precisa ter pelo menos 8 caracteres" },
      { status: 503 },
    );
  }
  if (pinResult !== "ok") {
    // Conta só PIN errado; chave nova limpa bloqueios antigos do debug.
    const limited = await rateLimit(
      clientKey(request, "profile-pin-v2"),
      10,
      10 * 60_000,
    );
    if (!limited.ok) {
      const mins = Math.max(1, Math.ceil(limited.retryAfterSec / 60));
      return Response.json(
        {
          error: `muitas tentativas; espere cerca de ${mins} min`,
        },
        {
          status: 429,
          headers: { "retry-after": String(limited.retryAfterSec) },
        },
      );
    }
    return Response.json({ error: "PIN incorreto" }, { status: 401 });
  }

  if (!signingKey()) {
    return Response.json(
      {
        error:
          "sessão não configurada (secret MOVIE_BOX_SESSION_SECRET obrigatório)",
      },
      { status: 503 },
    );
  }

  const setCookie = profileCookieHeader(profile.id);
  if (!setCookie) {
    return Response.json(
      { error: "sessão não configurada" },
      { status: 503 },
    );
  }

  return Response.json(
    { profile },
    {
      headers: {
        "cache-control": "private, no-store",
        "set-cookie": setCookie,
      },
    },
  );
}
