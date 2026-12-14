import { assertSameSiteMutation } from "@/lib/csrf";
import { profileFromBody } from "@/lib/honor-profile";
import { sendPushToProfiles } from "@/lib/push";
import { clientKey, rateLimit } from "@/lib/rate-limit";

/** Envia uma notificação de teste para o perfil logado (debug Android). */
export async function POST(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const limited = await rateLimit(clientKey(request, "push-test"), 5, 60_000);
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
    return Response.json({ error: "escolha quem você é" }, { status: 401 });
  }

  const result = await sendPushToProfiles([profile.id], {
    title: "Movie Box",
    body: `Teste ok, ${profile.name}. Se viu isso, o push está funcionando.`,
    url: "/",
    tag: `test-${profile.id}`,
    renotify: true,
  });

  if (result.attempted === 0) {
    return Response.json(
      {
        error:
          "nenhuma subscription salva para este perfil; ative as notificações de novo no app",
        ...result,
      },
      { status: 404 },
    );
  }

  return Response.json(
    { ok: result.sent > 0, ...result },
    { headers: { "cache-control": "private, no-store" } },
  );
}
