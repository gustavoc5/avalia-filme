/** Helpers de subscription no browser (Android Chrome PWA). */

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

const REFRESH_KEY = "movie-box-push-refreshed-at";
const REFRESH_EVERY_MS = 24 * 60 * 60 * 1000;

function refreshDue(): boolean {
  try {
    const last = Number(window.localStorage.getItem(REFRESH_KEY));
    return !Number.isFinite(last) || Date.now() - last > REFRESH_EVERY_MS;
  } catch {
    return true;
  }
}

function markRefreshed(): void {
  try {
    window.localStorage.setItem(REFRESH_KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

/**
 * Garante uma subscription válida no servidor para o perfil.
 * O servidor apaga endpoints mortos (404/410) sem avisar o aparelho, então
 * uma vez por dia troca a subscription local por uma nova.
 */
export async function syncPushSubscription(
  profileId: string,
  opts: { forceNew?: boolean } = {},
): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return { ok: false, error: "push não suportado" };
  }

  const vapidRes = await fetch("/api/push/vapid");
  if (!vapidRes.ok) {
    return { ok: false, error: "VAPID não configurado no servidor" };
  }
  const { publicKey } = (await vapidRes.json()) as { publicKey?: string };
  if (!publicKey) return { ok: false, error: "chave pública ausente" };

  if (Notification.permission !== "granted") {
    return { ok: false, error: "permissão não concedida" };
  }

  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  let previousEndpoint: string | null = null;

  if (sub && (opts.forceNew || refreshDue())) {
    previousEndpoint = sub.endpoint;
    await sub.unsubscribe().catch(() => false);
    sub = null;
  }

  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });
    markRefreshed();
  }

  const json = sub.toJSON();
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      profile_id: profileId,
      endpoint: json.endpoint,
      keys: json.keys,
      previous_endpoint:
        previousEndpoint && previousEndpoint !== json.endpoint
          ? previousEndpoint
          : null,
    }),
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: data.error || "falha ao salvar subscription" };
  }
  return { ok: true };
}
