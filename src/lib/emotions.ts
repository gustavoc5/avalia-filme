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
  "hilário 🤪",
  "tenso 😰",
  "previsível 🫩",
  "obra-prima 🤌",
  "meia-boca 🫥",
  "vale a pena 🙃",
  "choraminguei 😭",
  "surreal 🤯",
  "irritante 😠",
  "viciante 🫙",
] as const;

export type EmotionTag = (typeof EMOTION_TAGS)[number];

/** Tags antigas sem emoji → versão canônica. */
export const EMOTION_LEGACY: Record<string, EmotionTag> = {
  hilário: "hilário 🤪",
  tenso: "tenso 😰",
  previsível: "previsível 🫩",
  "obra-prima": "obra-prima 🤌",
  "meia-boca": "meia-boca 🫥",
  "vale a pena": "vale a pena 🙃",
  choraminguei: "choraminguei 😭",
  surreal: "surreal 🤯",
  irritante: "irritante 😠",
  viciante: "viciante 🫙",
};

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

export function canonicalizeEmotionTag(value: string): EmotionTag | null {
  const tag = value.trim();
  if (EMOTION_SET.has(tag)) return tag as EmotionTag;
  return EMOTION_LEGACY[tag] ?? null;
}

export function normalizeEmotionTags(value: unknown): EmotionTag[] {
  if (!Array.isArray(value)) return [];
  const out: EmotionTag[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const canonical = canonicalizeEmotionTag(String(item ?? ""));
    if (!canonical || seen.has(canonical)) continue;
    seen.add(canonical);
    out.push(canonical);
  }
  return out;
}

/** Exibe tags do banco (com ou sem emoji legado) na forma canônica. */
export function displayEmotionTags(
  value: string[] | null | undefined,
): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const canonical = canonicalizeEmotionTag(String(item ?? ""));
    const label = canonical ?? String(item ?? "").trim();
    if (!label || seen.has(label)) continue;
    seen.add(label);
    out.push(label);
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

export const WATCHED_PRECISIONS = ["day", "month", "year"] as const;
export type WatchedPrecision = (typeof WATCHED_PRECISIONS)[number];

const WATCHED_PRECISION_SET = new Set<string>(WATCHED_PRECISIONS);

export const MONTH_LABELS_SHORT = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
] as const;

export function isWatchedPrecision(value: unknown): value is WatchedPrecision {
  return typeof value === "string" && WATCHED_PRECISION_SET.has(value);
}

export function normalizeWatchedPrecision(
  value: unknown,
): WatchedPrecision | null {
  if (value == null || value === "") return null;
  const raw = String(value).trim().toLowerCase();
  return isWatchedPrecision(raw) ? raw : null;
}

/**
 * Postgres DATE arrives as JS Date at UTC midnight of that calendar day.
 * Use UTC components so BR (UTC−3) does not shift the day backward.
 */
export function serializeWatchedAt(
  value: string | Date | null | undefined,
): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "string") {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
    return match?.[1] ?? null;
  }
  if (Number.isNaN(value.getTime())) return null;
  const y = value.getUTCFullYear();
  const m = String(value.getUTCMonth() + 1).padStart(2, "0");
  const d = String(value.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function serializeWatchedPrecision(
  value: unknown,
  watchedAt?: string | Date | null,
): WatchedPrecision | null {
  const normalized = normalizeWatchedPrecision(value);
  if (normalized) return normalized;
  // Legacy rows: treat stored date as full-day precision.
  return serializeWatchedAt(watchedAt) ? "day" : null;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Normalize UI parts into a DATE-compatible YYYY-MM-DD for Postgres. */
export function packWatchedAt(
  precision: WatchedPrecision,
  year: number,
  month = 1,
  day = 1,
): string {
  const y = Math.trunc(year);
  const m =
    precision === "year" ? 1 : Math.min(12, Math.max(1, Math.trunc(month)));
  const maxDay = daysInMonth(y, m);
  const d =
    precision === "day"
      ? Math.min(maxDay, Math.max(1, Math.trunc(day)))
      : 1;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function parseWatchedParts(
  value: string | Date | null | undefined,
  precision: WatchedPrecision | null | undefined,
): {
  year: number;
  month: number;
  day: number;
  precision: WatchedPrecision | null;
} {
  const raw = serializeWatchedAt(value);
  const prec = serializeWatchedPrecision(precision, raw);
  if (!raw) {
    return { year: 0, month: 0, day: 0, precision: prec };
  }
  const [ys, ms, ds] = raw.split("-");
  return {
    year: Number(ys) || 0,
    month: Number(ms) || 0,
    day: Number(ds) || 0,
    precision: prec,
  };
}

/** Compact date for feed/detail; respects day / month / year precision. */
export function formatWatchedAt(
  value: string | Date | null | undefined,
  precision?: WatchedPrecision | string | null,
): string | null {
  const parts = parseWatchedParts(value, normalizeWatchedPrecision(precision));
  if (!parts.year || !parts.precision) return null;
  if (parts.precision === "year") return `Assistiu ${parts.year}`;
  const monthLabel =
    MONTH_LABELS_SHORT[parts.month - 1] ?? String(parts.month).padStart(2, "0");
  if (parts.precision === "month") {
    return `Assistiu ${monthLabel}/${parts.year}`;
  }
  return `Assistiu ${String(parts.day).padStart(2, "0")}/${String(parts.month).padStart(2, "0")}/${parts.year}`;
}
