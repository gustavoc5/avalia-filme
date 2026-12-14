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

  try {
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
            "Nenhuma subscription salva pra este perfil. Toque em Ativar notificações de novo.",
          ...result,
        },
        { status: 404 },
      );
    }

    if (result.sent === 0) {
      return Response.json(
        {
          error:
            "Subscription encontrada, mas o envio falhou (endpoint expirado?). Ative de novo.",
          ...result,
        },
        { status: 502 },
      );
    }

    return Response.json(
      { ok: true, ...result },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("push test failed:", message);
    return Response.json(
      { error: `falha no servidor: ${message.slice(0, 180)}` },
      { status: 500 },
    );
  }
}
