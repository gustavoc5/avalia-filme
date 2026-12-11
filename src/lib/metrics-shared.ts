import {
  getProfile,
  isProfileId,
  PROFILES,
  type ProfileId,
} from "@/lib/profiles";

export type MetricsPeriod = "semana" | "mes" | "tudo";

/** Lista vazia = todo o grupo. */
export type MetricsPeople = ProfileId[];

/** @deprecated use MetricsPeople; mantido para links antigos de um só id */
export type MetricsPerson = "todos" | ProfileId;

export function parsePeriod(raw: string | undefined | null): MetricsPeriod {
  if (raw === "semana" || raw === "mes" || raw === "tudo") return raw;
  return "tudo";
}

export function isEveryone(people: MetricsPeople): boolean {
  return people.length === 0 || people.length >= PROFILES.length;
}

/** Aceita `amanda`, `amanda,ana-clara` ou array de searchParams. */
export function parsePeople(
  raw: string | string[] | undefined | null,
): MetricsPeople {
  if (raw == null) return [];
  const parts = (Array.isArray(raw) ? raw : [raw])
    .flatMap((s) => String(s).split(","))
    .map((s) => s.trim())
    .filter((s) => s && s !== "todos");
  const set = new Set(parts.filter(isProfileId));
  return PROFILES.map((p) => p.id).filter((id) => set.has(id));
}

/** Compat: um id ou todos. */
export function parsePerson(raw: string | undefined | null): MetricsPerson {
  const people = parsePeople(raw);
  if (isEveryone(people)) return "todos";
  return people[0] ?? "todos";
}

export function periodLabel(period: MetricsPeriod): string {
  if (period === "semana") return "últimos 7 dias";
  if (period === "mes") return "últimos 30 dias";
  return "todo o tempo";
}

export function peopleScopeLabel(people: MetricsPeople): string {
  if (isEveryone(people)) return "Ranking e hábitos do grupo";
  const names = people
    .map((id) => getProfile(id)?.name)
    .filter((n): n is string => Boolean(n));
  if (names.length === 0) return "Ranking e hábitos do grupo";
  if (names.length === 1) return `Hábitos de ${names[0]}`;
  if (names.length === 2) return `Hábitos de ${names[0]} e ${names[1]}`;
  return `Hábitos de ${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

export function metricsHref(opts: {
  periodo?: MetricsPeriod;
  quem?: MetricsPeople | ProfileId | "todos";
}): string {
  const q = new URLSearchParams();
  if (opts.periodo && opts.periodo !== "tudo") {
    q.set("periodo", opts.periodo);
  }

  let people: MetricsPeople = [];
  if (opts.quem == null || opts.quem === "todos") {
    people = [];
  } else if (typeof opts.quem === "string") {
    people = isProfileId(opts.quem) ? [opts.quem] : [];
  } else {
    people = opts.quem;
  }

  if (!isEveryone(people) && people.length > 0) {
    q.set("quem", people.join(","));
  }

  const s = q.toString();
  return s ? `/metricas?${s}` : "/metricas";
}

/** Liga/desliga uma pessoa no filtro multi. */
export function togglePersonInFilter(
  current: MetricsPeople,
  id: ProfileId,
): MetricsPeople {
  if (isEveryone(current)) {
    return [id];
  }
  if (current.includes(id)) {
    return current.filter((x) => x !== id);
  }
  const next = PROFILES.map((p) => p.id).filter(
    (pid) => current.includes(pid) || pid === id,
  );
  if (next.length >= PROFILES.length) return [];
  return next;
}
