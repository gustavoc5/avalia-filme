import { assertSameSiteMutation } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { profileFromBody } from "@/lib/honor-profile";
import { clientKey, rateLimit } from "@/lib/rate-limit";

type PushKeys = { p256dh: string; auth: string };

function parseSubscription(body: Record<string, unknown>): {
  endpoint: string;
  keys: PushKeys;
} | null {
  const endpoint = String(body.endpoint ?? "").trim();
  if (!endpoint.startsWith("https://")) return null;

  const keysRaw = body.keys;
  if (!keysRaw || typeof keysRaw !== "object") return null;
  const keysObj = keysRaw as Record<string, unknown>;
  const p256dh = String(keysObj.p256dh ?? "").trim();
  const auth = String(keysObj.auth ?? "").trim();
  if (!p256dh || !auth) return null;

  return { endpoint: endpoint.slice(0, 2048), keys: { p256dh, auth } };
}

export async function POST(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const limited = await rateLimit(
    clientKey(request, "push-subscribe"),
    20,
    60_000,
  );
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

  const sub = parseSubscription(body);
  if (!sub) {
    return Response.json({ error: "subscription inválida" }, { status: 400 });
  }

  const userAgent = (request.headers.get("user-agent") ?? "").slice(0, 400) || null;

  try {
    await sql(
      `insert into push_subscriptions (profile_id, endpoint, keys, user_agent, updated_at)
       values ($1, $2, $3::jsonb, $4, now())
       on conflict (endpoint) do update set
         profile_id = excluded.profile_id,
         keys = excluded.keys,
         user_agent = excluded.user_agent,
         updated_at = now()`,
      [profile.id, sub.endpoint, JSON.stringify(sub.keys), userAgent],
    );

    const previous = String(body.previous_endpoint ?? "").trim();
    if (previous && previous !== sub.endpoint) {
      await sql(`delete from push_subscriptions where endpoint = $1`, [
        previous,
      ]);
    }

    return Response.json(
      { ok: true },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("push subscribe failed:", message);
    return Response.json(
      { error: "não foi possível salvar a subscription" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const limited = await rateLimit(
    clientKey(request, "push-unsubscribe"),
    20,
    60_000,
  );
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

  const endpoint = String(body.endpoint ?? "").trim();
  if (!endpoint) {
    return Response.json({ error: "endpoint obrigatório" }, { status: 400 });
  }

  try {
    await sql(
      `delete from push_subscriptions
       where endpoint = $1 and profile_id = $2`,
      [endpoint, profile.id],
    );
    return Response.json(
      { ok: true },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("push unsubscribe failed:", message);
    return Response.json(
      { error: "não foi possível remover a subscription" },
      { status: 500 },
    );
  }
}
