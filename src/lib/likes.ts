export const REACTIONS = [
  { id: "curti", label: "Curtir", short: "♥" },
  { id: "amei", label: "Amei", short: "★" },
  { id: "discordo", label: "Discordo", short: "≠" },
] as const;

export type ReactionId = (typeof REACTIONS)[number]["id"];

const REACTION_SET = new Set<string>(REACTIONS.map((r) => r.id));

export function isReactionId(value: unknown): value is ReactionId {
  return typeof value === "string" && REACTION_SET.has(value);
}

export function normalizeReaction(value: unknown): ReactionId {
  if (isReactionId(value)) return value;
  return "curti";
}

export function reactionLabel(id: string): string {
  return REACTIONS.find((r) => r.id === id)?.label ?? "Curtir";
}
