import { createHmac, timingSafeEqual } from "node:crypto";
import { getProfile, type Profile, type ProfileId, isProfileId } from "@/lib/profiles";

export const PROFILE_COOKIE = "mb_profile";

function signingKey(): string {
  const appId = process.env.CURSOR_APP_ID?.trim() ?? "";
  if (appId !== "") return `movie-box-profile:${appId}`;
  // Local/dev only — production publish always sets CURSOR_APP_ID.
  return "movie-box-local-dev-only";
}

function sign(profileId: ProfileId): string {
  return createHmac("sha256", signingKey()).update(profileId).digest("base64url");
}

export function encodeProfileCookie(profileId: ProfileId): string {
  return `${profileId}.${sign(profileId)}`;
}

export function verifyProfileCookieValue(raw: string | undefined): Profile | null {
  if (!raw) return null;
  const dot = raw.indexOf(".");
  if (dot <= 0) return null;
  const id = raw.slice(0, dot);
  const mac = raw.slice(dot + 1);
  if (!isProfileId(id) || !mac) return null;
  const expected = sign(id);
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

export function profileCookieHeader(profileId: ProfileId | null): string {
  const secure =
    process.env.NODE_ENV === "production" ||
    Boolean(process.env.CURSOR_APP_ID?.trim());
  if (!profileId) {
    return `${PROFILE_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${
      secure ? "; Secure" : ""
    }`;
  }
  const value = encodeURIComponent(encodeProfileCookie(profileId));
  return `${PROFILE_COOKIE}=${value}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${
    secure ? "; Secure" : ""
  }`;
}
