"use client";

import { useEffect, useState } from "react";
import { useProfile } from "@/components/ProfileProvider";
import { syncPushSubscription } from "@/lib/push-client";

const DISMISS_KEY = "movie-box-push-dismissed";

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

    const android = isAndroidChrome();
    const dismissed =
      typeof window !== "undefined" &&
      window.localStorage.getItem(`${DISMISS_KEY}:${profile.id}`) === "1";

    let cancelled = false;
    (async () => {
      try {
        if (Notification.permission === "granted") {
          const synced = await syncPushSubscription(profile.id);
          if (cancelled) return;
          if (synced.ok) {
            setEnabled(true);
            setVisible(false);
            return;
          }
        }

        if (Notification.permission === "denied") {
          setVisible(false);
          return;
        }
        setVisible(
          !dismissed && (android || process.env.NODE_ENV !== "production"),
        );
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
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage("Permissão negada pelo navegador.");
        return;
      }

      const synced = await syncPushSubscription(profile.id, { forceNew: true });
      if (!synced.ok) {
        setMessage(synced.error || "Não foi possível ativar.");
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
    <div
      className="pwa-banner pwa-banner--push"
      role="region"
      aria-label="Notificações"
    >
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
        <p className={`pwa-banner__status${enabled ? " is-ok" : ""}`}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
