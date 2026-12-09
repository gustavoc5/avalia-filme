import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { getProfile, type Profile, type ProfileId, isProfileId } from "@/lib/profiles";

export const PROFILE_COOKIE = "mb_profile";

const cache = globalThis as unknown as { __mbSessionKey?: string };

/**
 * MAC key must come from MOVIE_BOX_SESSION_SECRET in production.
 * Never derive from CURSOR_APP_ID. Local/dev without that secret uses an
 * ephemeral in-memory key (not a fixed string in source).
 */
export function signingKey(): string | null {
  const sessionSecret = process.env.MOVIE_BOX_SESSION_SECRET?.trim() ?? "";
  if (sessionSecret !== "") {
    return createHash("sha256")
      .update(`mb-sess:${sessionSecret}`)
      .digest("hex");
  }
  if (process.env.CURSOR_APP_ID?.trim()) {
    return null;
  }
  cache.__mbSessionKey ??= randomBytes(32).toString("hex");
  return cache.__mbSessionKey;
}

function sign(profileId: ProfileId, key: string): string {
  return createHmac("sha256", key).update(profileId).digest("base64url");
}

export function encodeProfileCookie(profileId: ProfileId): string | null {
  const key = signingKey();
  if (!key) return null;
  return `${profileId}.${sign(profileId, key)}`;
}

export function verifyProfileCookieValue(raw: string | undefined): Profile | null {
  if (!raw) return null;
  const key = signingKey();
  if (!key) return null;
  const dot = raw.indexOf(".");
  if (dot <= 0) return null;
  const id = raw.slice(0, dot);
  const mac = raw.slice(dot + 1);
  if (!isProfileId(id) || !mac) return null;
  const expected = sign(id, key);
  try {
    const a = Buffer.from(mac);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  return getProfile(id);
}

export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    if (trimmed.slice(0, eq) !== name) continue;
    return decodeURIComponent(trimmed.slice(eq + 1));
  }
  return undefined;
}

export function getSessionProfile(request: Request): Profile | null {
  return verifyProfileCookieValue(readCookie(request, PROFILE_COOKIE));
}

/** Session for Route Handlers — 401 JSON when missing. */
export function requireSessionProfile(
  request: Request,
): Profile | Response {
  const profile = getSessionProfile(request);
  if (!profile) {
    return Response.json(
      { error: "escolha quem você é" },
      { status: 401, headers: { "cache-control": "private, no-store" } },
    );
  }
  return profile;
}

export function isProfile(value: Profile | Response): value is Profile {
  return !(value instanceof Response);
}

/** Defense for cookie-authenticated state-changing requests. */
export function assertSameSiteMutation(request: Request): Response | null {
  const site = (request.headers.get("sec-fetch-site") ?? "").toLowerCase();
  if (site === "same-origin" || site === "none" || site === "") {
    if (site === "") {
      const origin = request.headers.get("origin");
      if (origin == null || origin === "null" || origin === "") {
        return Response.json({ error: "origem inválida" }, { status: 403 });
      }
    }
    return null;
  }
  return Response.json({ error: "origem inválida" }, { status: 403 });
}

export function profileCookieHeader(profileId: ProfileId | null): string | null {
  const secure =
    process.env.NODE_ENV === "production" ||
    Boolean(process.env.CURSOR_APP_ID?.trim());
  if (!profileId) {
    return `${PROFILE_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${
      secure ? "; Secure" : ""
    }`;
  }
  const encoded = encodeProfileCookie(profileId);
  if (!encoded) return null;
  const value = encodeURIComponent(encoded);
  return `${PROFILE_COOKIE}=${value}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${
    secure ? "; Secure" : ""
  }`;
}
