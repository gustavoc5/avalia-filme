import { timingSafeEqual } from "node:crypto";
import type { ProfileId } from "@/lib/profiles";
import { PROFILES } from "@/lib/profiles";

const MIN_PROD_PIN_LEN = 8;

/** Env format: amanda=....;ana-clara=....;gustavo=.... */
export function pinsConfigured(): boolean {
  return (process.env.MOVIE_BOX_PROFILE_PINS?.trim() ?? "") !== "";
}

function parsePinMap(raw: string): Map<ProfileId, string> {
  const map = new Map<ProfileId, string>();
  for (const chunk of raw.split(/[;\n,]+/)) {
    const part = chunk.trim();
    if (!part) continue;
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const id = part.slice(0, eq).trim();
    const pin = part.slice(eq + 1).trim();
    if (
      (id === "amanda" || id === "ana-clara" || id === "gustavo") &&
      pin.length > 0
    ) {
      map.set(id, pin);
    }
  }
  return map;
}

function localDevPins(): Map<ProfileId, string> {
  const map = new Map<ProfileId, string>();
  for (const p of PROFILES) map.set(p.id, "demo");
  return map;
}

export function pinMapStatus(): {
  configured: boolean;
  profiles: Record<ProfileId, boolean>;
} {
  const fromEnv = process.env.MOVIE_BOX_PROFILE_PINS?.trim() ?? "";
  if (fromEnv === "") {
    return {
      configured: false,
      profiles: { amanda: false, "ana-clara": false, gustavo: false },
    };
  }
  const map = parsePinMap(fromEnv);
  return {
    configured: true,
    profiles: {
      amanda: map.has("amanda"),
      "ana-clara": map.has("ana-clara"),
      gustavo: map.has("gustavo"),
    },
  };
}

export function getExpectedPin(profileId: ProfileId): string | null {
  const fromEnv = process.env.MOVIE_BOX_PROFILE_PINS?.trim() ?? "";
  if (fromEnv !== "") {
    return parsePinMap(fromEnv).get(profileId) ?? null;
  }
  if (!process.env.CURSOR_APP_ID?.trim()) {
    return localDevPins().get(profileId) ?? null;
  }
  return null;
}

export function verifyProfilePin(
  profileId: ProfileId,
  pin: string,
): "ok" | "bad_pin" | "pins_unset" | "pins_malformed" | "pin_too_short" {
  const fromEnv = process.env.MOVIE_BOX_PROFILE_PINS?.trim() ?? "";
  const expected = getExpectedPin(profileId);
  if (expected == null) {
    if (fromEnv !== "") return "pins_malformed";
    return "pins_unset";
  }
  if (
    process.env.CURSOR_APP_ID?.trim() &&
    expected.length < MIN_PROD_PIN_LEN
  ) {
    return "pin_too_short";
  }
  const a = Buffer.from(pin.normalize("NFKC"));
  const b = Buffer.from(expected.normalize("NFKC"));
  if (a.length !== b.length) return "bad_pin";
  try {
    return timingSafeEqual(a, b) ? "ok" : "bad_pin";
  } catch {
    return "bad_pin";
  }
}

export function usingLocalDemoPins(): boolean {
  return !pinsConfigured() && !process.env.CURSOR_APP_ID?.trim();
}
