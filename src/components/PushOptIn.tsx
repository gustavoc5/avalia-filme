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
  const [testing, setTesting] = useState(false);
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
        // Re-sync local subscription → servidor (corrige activate que não salvou).
        if (Notification.permission === "granted") {
          const synced = await syncPushSubscription(profile.id);
          if (cancelled) return;
          if (synced.ok) {
            setEnabled(true);
            setVisible(false);
            return;
          }
        }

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

      const synced = await syncPushSubscription(profile.id);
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

  async function sendTest() {
    if (!profile || testing) return;
    setTesting(true);
    setMessage("");
    try {
      const synced = await syncPushSubscription(profile.id);
      if (!synced.ok) {
        setMessage(
          synced.error ||
            "Não deu pra salvar a subscription. Ative as notificações de novo.",
        );
        return;
      }
      const res = await fetch("/api/push/test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ profile_id: profile.id }),
      });
      const raw = await res.text();
      let data: { error?: string; sent?: number } = {};
      try {
        data = JSON.parse(raw) as { error?: string; sent?: number };
      } catch {
        data = {};
      }
      if (!res.ok) {
        setMessage(
          data.error ||
            `Teste falhou (HTTP ${res.status}). ${raw.slice(0, 120)}`,
        );
        return;
      }
      setMessage(
        data.sent && data.sent > 0
          ? "Teste enviado. Olha a barra de notificações."
          : "Servidor respondeu, mas não enviou (sem subscription?).",
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setMessage(`Falha no teste: ${msg}`);
    } finally {
      setTesting(false);
    }
  }

  if (!visible && !message && !enabled) return null;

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
      {enabled && !visible ? (
        <div className="pwa-banner__actions">
          <button
            type="button"
            className="btn-secondary pwa-banner__btn"
            onClick={sendTest}
            disabled={testing}
          >
            {testing ? "Enviando…" : "Testar notificação"}
          </button>
        </div>
      ) : null}
      {message ? (
        <p className={`pwa-banner__status${enabled ? " is-ok" : ""}`}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
