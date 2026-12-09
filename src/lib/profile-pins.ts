import { timingSafeEqual } from "node:crypto";
import type { ProfileId } from "@/lib/profiles";
import { PROFILES } from "@/lib/profiles";

const MIN_PROD_PIN_LEN = 8;

/** Env format: amanda=....;ana-clara=....;gustavo=.... */
export function pinsConfigured(): boolean {
  return (process.env.MOVIE_BOX_PROFILE_PINS?.trim() ?? "") !== "";
}

function normalizeProfileKey(raw: string): ProfileId | null {
  const key = raw
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/['"`]/g, "")
    .replace(/[\u2013\u2014_/\s]+/g, "-")
    .replace(/-+/g, "-");
  if (key === "amanda") return "amanda";
  if (key === "ana-clara" || key === "anaclara" || key === "ana") {
    return "ana-clara";
  }
  if (key === "gustavo") return "gustavo";
  return null;
}

/** Strip BOM / weird spaces and normalize separators before parse. */
function sanitizePinEnv(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .normalize("NFKC")
    .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, " ")
    .replace(/[\uFF1A\uFF1D]/g, "=") // fullwidth : =
    .replace(/[\uFF1B\u3001]/g, ";")
    .trim();
}

function parsePinMap(raw: string): Map<ProfileId, string> {
  const map = new Map<ProfileId, string>();
  const cleaned = sanitizePinEnv(raw);

  // JSON object fallback: {"amanda":"...","ana-clara":"..."}
  if (cleaned.startsWith("{")) {
    try {
      const obj = JSON.parse(cleaned) as Record<string, unknown>;
      for (const [k, v] of Object.entries(obj)) {
        const id = normalizeProfileKey(k);
        const pin = String(v ?? "").trim();
        if (id && pin) map.set(id, pin);
      }
      if (map.size > 0) return map;
    } catch {
      // fall through to key=value parsing
    }
  }

  for (const chunk of cleaned.split(/[;\n,|]+/)) {
    const part = chunk.trim();
    if (!part) continue;
    const sep = Math.max(part.indexOf("="), part.indexOf(":"));
    if (sep <= 0) continue;
    const id = normalizeProfileKey(part.slice(0, sep));
    const pin = part
      .slice(sep + 1)
      .trim()
      .replace(/^['"]|['"]$/g, "");
    if (id && pin.length > 0) {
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
  parsedCount: number;
  envLen: number;
  hasAmandaToken: boolean;
  hasEquals: boolean;
} {
  const fromEnv = process.env.MOVIE_BOX_PROFILE_PINS?.trim() ?? "";
  if (fromEnv === "") {
    return {
      configured: false,
      parsedCount: 0,
      envLen: 0,
      hasAmandaToken: false,
      hasEquals: false,
    };
  }
  const cleaned = sanitizePinEnv(fromEnv);
  return {
    configured: true,
    parsedCount: parsePinMap(fromEnv).size,
    envLen: fromEnv.length,
    hasAmandaToken: /amanda/i.test(cleaned),
    hasEquals: cleaned.includes("=") || cleaned.includes(":"),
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
