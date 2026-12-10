import { getProfile, isProfileId, type Profile } from "@/lib/profiles";

/** Trust the chosen group name from the client (honor system / private link). */
export function profileFromBody(
  body: Record<string, unknown>,
): Profile | null {
  const raw = body.profile_id;
  if (typeof raw !== "string" || !isProfileId(raw)) return null;
  return getProfile(raw);
}
