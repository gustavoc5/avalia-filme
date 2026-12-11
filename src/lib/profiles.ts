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

/** Other trio members listed as co-watchers; never includes self. */
export function normalizeWatchedWith(
  value: unknown,
  selfId: string,
): ProfileId[] {
  if (!Array.isArray(value)) return [];
  const out: ProfileId[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const id = String(item ?? "").trim();
    if (!isProfileId(id) || id === selfId || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function companionsLabel(
  ids: string[] | null | undefined,
): string | null {
  if (!Array.isArray(ids) || ids.length === 0) return null;
  const names = ids
    .map((id) => getProfile(id)?.name)
    .filter((n): n is string => Boolean(n));
  if (names.length === 0) return null;
  if (names.length === 1) return `com ${names[0]}`;
  if (names.length === 2) return `com ${names[0]} e ${names[1]}`;
  return `com ${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}
