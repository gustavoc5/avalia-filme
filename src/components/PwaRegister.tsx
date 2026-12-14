"use client";

import { useEffect } from "react";

/** Registers the service worker once on the client (Android Chrome PWA). */
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          // Force update check so push handler stays current after deploys.
          void reg.update();
        })
        .catch(() => {
          // ignore; push/install still degrade gracefully
        });
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}
