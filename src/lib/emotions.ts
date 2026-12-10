export const REWATCH_OPTIONS = [
  { id: "sim", label: "Sim" },
  { id: "talvez", label: "Talvez" },
  { id: "nao", label: "Não" },
] as const;

export type RewatchWorth = (typeof REWATCH_OPTIONS)[number]["id"];

export const EMOTION_TAGS = [
  "plot twist 😵‍💫",
  "emocionante 🥹",
  "decepcionou 🥲",
  "gustavo dormiu 😴",
  "hilário",
  "tenso",
  "previsível",
  "obra-prima",
  "meia-boca",
  "vale a pena",
  "choraminguei",
  "surreal",
  "irritante",
  "viciante",
] as const;

export type EmotionTag = (typeof EMOTION_TAGS)[number];

const REWATCH_SET = new Set<string>(REWATCH_OPTIONS.map((o) => o.id));
const EMOTION_SET = new Set<string>(EMOTION_TAGS);

export function isRewatchWorth(value: unknown): value is RewatchWorth {
  return typeof value === "string" && REWATCH_SET.has(value);
}

export function normalizeRewatchWorth(value: unknown): RewatchWorth | null {
  if (value == null || value === "") return null;
  const raw = String(value).trim().toLowerCase();
  // Accept accented UI spelling; store ASCII in DB.
  if (raw === "não" || raw === "nao") return "nao";
  return isRewatchWorth(raw) ? raw : null;
}

export function normalizeEmotionTags(value: unknown): EmotionTag[] {
  if (!Array.isArray(value)) return [];
  const out: EmotionTag[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const tag = String(item ?? "").trim();
    if (!EMOTION_SET.has(tag) || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag as EmotionTag);
  }
  return out;
}

export function rewatchLabel(
  value: RewatchWorth | string | null | undefined,
): string | null {
  if (!value) return null;
  const id = value === "não" ? "nao" : value;
  const found = REWATCH_OPTIONS.find((o) => o.id === id);
  return found ? `Reassistir: ${found.label}` : null;
}

/** Compact date for feed/detail (dd/mm/aaaa). */
export function formatWatchedAt(value: string | Date | null | undefined): string | null {
  if (value == null || value === "") return null;
  const raw = typeof value === "string" ? value.slice(0, 10) : value.toISOString().slice(0, 10);
  const [y, m, d] = raw.split("-");
  if (!y || !m || !d) return null;
  return `Assistiu ${d}/${m}/${y}`;
}

export function serializeWatchedAt(
  value: string | Date | null | undefined,
): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "string") return value.slice(0, 10);
  if (Number.isNaN(value.getTime())) return null;
  return value.toISOString().slice(0, 10);
}
