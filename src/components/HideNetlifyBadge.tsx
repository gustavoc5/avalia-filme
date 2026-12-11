"use client";

import { useEffect } from "react";

const BADGE_FRAME_ID = "nl-badge-frame";
const HUD_SCRIPT_HINT = "/.netlify/scripts/hud";

function scrubNetlifyBadge(root: ParentNode = document) {
  root.querySelectorAll(`#${BADGE_FRAME_ID}`).forEach((node) => node.remove());
  root
    .querySelectorAll<HTMLScriptElement>(`script[src*="${HUD_SCRIPT_HINT}"]`)
    .forEach((node) => node.remove());
  root
    .querySelectorAll<HTMLElement>(
      "[data-nf-variant], [data-netlify-site-id][data-app-host]",
    )
    .forEach((node) => {
      if (
        node.tagName === "SCRIPT" ||
        node.id === BADGE_FRAME_ID ||
        node.getAttribute("src")?.includes(HUD_SCRIPT_HINT)
      ) {
        node.remove();
      }
    });
}

/** Removes the edge-injected Free-plan "Powered by Netlify" HUD/badge. */
export function HideNetlifyBadge() {
  useEffect(() => {
    scrubNetlifyBadge();

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (
            node.id === BADGE_FRAME_ID ||
            (node instanceof HTMLScriptElement &&
              node.src.includes(HUD_SCRIPT_HINT)) ||
            node.matches?.(
              `#${BADGE_FRAME_ID}, script[src*="${HUD_SCRIPT_HINT}"]`,
            )
          ) {
            node.remove();
            continue;
          }
          scrubNetlifyBadge(node);
        }
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });

    return () => observer.disconnect();
  }, []);

  return null;
}
