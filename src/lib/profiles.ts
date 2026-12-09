export type ProfileId = "amanda" | "ana-clara" | "gustavo";

export type Profile = {
  id: ProfileId;
  name: string;
};

export const PROFILES: Profile[] = [
  { id: "amanda", name: "Amanda" },
  { id: "ana-clara", name: "Ana Clara" },
  { id: "gustavo", name: "Gustavo" },
];

export const PROFILE_STORAGE_KEY = "movie-box-profile-id";

export function isProfileId(value: unknown): value is ProfileId {
  return (
    value === "amanda" || value === "ana-clara" || value === "gustavo"
  );
}

export function getProfile(id: string | null | undefined): Profile | null {
  if (!isProfileId(id)) return null;
  return PROFILES.find((p) => p.id === id) ?? null;
}

export function parseProfileFromBody(
  body: Record<string, unknown>,
): Profile | null {
  const raw = body.profile_id ?? body.profileId;
  return getProfile(typeof raw === "string" ? raw : null);
}
