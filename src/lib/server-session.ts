import { cookies } from "next/headers";
import {
  PROFILE_COOKIE,
  verifyProfileCookieValue,
} from "@/lib/profile-session";
import type { Profile } from "@/lib/profiles";

/** Signed profile cookie for Server Components / RSC — no DB until this passes. */
export async function getServerSessionProfile(): Promise<Profile | null> {
  const jar = await cookies();
  return verifyProfileCookieValue(jar.get(PROFILE_COOKIE)?.value);
}
