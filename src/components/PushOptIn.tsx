"use client";

import { useEffect, useState } from "react";
import { useProfile } from "@/components/ProfileProvider";

const DISMISS_KEY = "movie-box-push-dismissed";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

function pushSupported(): boolean {
  if (typeof window === "undefined") return false;
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function isAndroidChrome(): boolean {
  const ua = navigator.userAgent || "";
  return /Android/i.test(ua) && /Chrome/i.test(ua) && !/EdgA/i.test(ua);
}

export function PushOptIn() {
  const { profile, ready } = useProfile();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (!ready || !profile) {
      setVisible(false);
      return;
    }
    if (!pushSupported()) {
      setVisible(false);
      return;
    }
    // Prefer Android Chrome; still allow Chromium desktop for testing.
    const android = isAndroidChrome();
    const dismissed =
      typeof window !== "undefined" &&
      window.localStorage.getItem(`${DISMISS_KEY}:${profile.id}`) === "1";

    let cancelled = false;
    (async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        const existing = await reg.pushManager.getSubscription();
        if (cancelled) return;
        if (existing) {
          setEnabled(true);
          setVisible(false);
          return;
        }
        if (Notification.permission === "denied") {
          setVisible(false);
          return;
        }
        setVisible(!dismissed && (android || process.env.NODE_ENV !== "production"));
      } catch {
        if (!cancelled) setVisible(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, profile]);

  async function enable() {
    if (!profile || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const vapidRes = await fetch("/api/push/vapid");
      if (!vapidRes.ok) {
        setMessage("Notificações ainda não estão configuradas no servidor.");
        return;
      }
      const { publicKey } = (await vapidRes.json()) as { publicKey?: string };
      if (!publicKey) {
        setMessage("Chave VAPID ausente.");
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage("Permissão negada pelo navegador.");
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      });
      const json = sub.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile_id: profile.id,
          endpoint: json.endpoint,
          keys: json.keys,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setMessage(data.error || "Não foi possível ativar.");
        return;
      }
      setEnabled(true);
      setVisible(false);
      setMessage("Notificações ativas.");
    } catch (error) {
      console.error(error);
      setMessage("Falha ao ativar notificações.");
    } finally {
      setBusy(false);
    }
  }

  function dismiss() {
    if (profile) {
      try {
        window.localStorage.setItem(`${DISMISS_KEY}:${profile.id}`, "1");
      } catch {
        // ignore
      }
    }
    setVisible(false);
  }

  if (!visible && !message) return null;

  return (
    <div className="pwa-banner pwa-banner--push" role="region" aria-label="Notificações">
      {visible ? (
        <>
          <p className="pwa-banner__copy">
            Receba avisos quando alguém do grupo avaliar ou marcar que viu um
            filme com você.
          </p>
          <div className="pwa-banner__actions">
            <button
              type="button"
              className="btn-primary pwa-banner__btn"
              onClick={enable}
              disabled={busy}
            >
              {busy ? "Ativando…" : "Ativar notificações"}
            </button>
            <button type="button" className="text-link-btn" onClick={dismiss}>
              Agora não
            </button>
          </div>
        </>
      ) : null}
      {message ? (
        <p className={`pwa-banner__status${enabled ? " is-ok" : ""}`}>{message}</p>
      ) : null}
    </div>
  );
}
