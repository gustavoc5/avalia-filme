import { getVapidPublicKey } from "@/lib/push";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const limited = await rateLimit(
    clientKey(request, "push-vapid"),
    60,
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

  const publicKey = getVapidPublicKey();
  if (!publicKey) {
    return Response.json(
      { error: "notificações não configuradas" },
      { status: 503 },
    );
  }

  return Response.json(
    { publicKey },
    { headers: { "cache-control": "private, no-store" } },
  );
}
