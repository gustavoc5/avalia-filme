import { describe, expect, it } from "vitest";
import {
  formatWatchedAt,
  normalizeEmotionTags,
  normalizeRewatchWorth,
  normalizeWatchedPrecision,
  packWatchedAt,
  parseWatchedParts,
  rewatchLabel,
  serializeWatchedAt,
  serializeWatchedPrecision,
} from "@/lib/emotions";

describe("normalizeRewatchWorth", () => {
  it("aceita não com acento e grava ASCII nao", () => {
    expect(normalizeRewatchWorth("não")).toBe("nao");
    expect(normalizeRewatchWorth("Não")).toBe("nao");
    expect(normalizeRewatchWorth("NÃO")).toBe("nao");
  });

  it("aceita nao sem acento e as opções ASCII", () => {
    expect(normalizeRewatchWorth("nao")).toBe("nao");
    expect(normalizeRewatchWorth("sim")).toBe("sim");
    expect(normalizeRewatchWorth("talvez")).toBe("talvez");
  });

  it("rejeita vazio e valores inválidos", () => {
    expect(normalizeRewatchWorth(null)).toBeNull();
    expect(normalizeRewatchWorth("")).toBeNull();
    expect(normalizeRewatchWorth("maybe")).toBeNull();
    expect(normalizeRewatchWorth(12)).toBeNull();
  });
});

describe("rewatchLabel", () => {
  it("rotula nao e o legado com acento", () => {
    expect(rewatchLabel("nao")).toBe("Reassistir: Não");
    expect(rewatchLabel("não")).toBe("Reassistir: Não");
    expect(rewatchLabel("sim")).toBe("Reassistir: Sim");
    expect(rewatchLabel(null)).toBeNull();
  });
});

describe("normalizeEmotionTags", () => {
  it("mantém só tags conhecidas, sem duplicata, e migra legado", () => {
    expect(
      normalizeEmotionTags(["tenso", "tenso", "fake", "obra-prima"]),
    ).toEqual(["tenso 😰", "obra-prima 🤌"]);
  });

  it("aceita tags já com emoji", () => {
    expect(normalizeEmotionTags(["hilário 🤪", "viciante 🫙"])).toEqual([
      "hilário 🤪",
      "viciante 🫙",
    ]);
  });

  it("ignora entrada que não é array", () => {
    expect(normalizeEmotionTags("tenso")).toEqual([]);
    expect(normalizeEmotionTags(null)).toEqual([]);
  });
});

describe("serializeWatchedAt", () => {
  it("extrai YYYY-MM-DD de string ISO sem deslocar o dia", () => {
    expect(serializeWatchedAt("2024-01-15T00:00:00.000Z")).toBe("2024-01-15");
    expect(serializeWatchedAt("2024-01-15")).toBe("2024-01-15");
  });

  it("usa UTC em Date de meia-noite (DATE do Postgres)", () => {
    const utcMidnight = new Date(Date.UTC(2024, 0, 15));
    expect(serializeWatchedAt(utcMidnight)).toBe("2024-01-15");
  });

  it("trata nulos e inválidos", () => {
    expect(serializeWatchedAt(null)).toBeNull();
    expect(serializeWatchedAt("")).toBeNull();
    expect(serializeWatchedAt("não-é-data")).toBeNull();
    expect(serializeWatchedAt(new Date(Number.NaN))).toBeNull();
  });
});

describe("watched precision + pack", () => {
  it("normaliza precisão e infere day em linhas legadas", () => {
    expect(normalizeWatchedPrecision("month")).toBe("month");
    expect(normalizeWatchedPrecision("WEEK")).toBeNull();
    expect(serializeWatchedPrecision(null, "2024-03-01")).toBe("day");
    expect(serializeWatchedPrecision("year", null)).toBe("year");
  });

  it("empacota precisão year/month/day em DATE", () => {
    expect(packWatchedAt("year", 2020, 8, 20)).toBe("2020-01-01");
    expect(packWatchedAt("month", 2020, 8, 20)).toBe("2020-08-01");
    expect(packWatchedAt("day", 2020, 2, 31)).toBe("2020-02-29");
  });

  it("formata e parseia partes respeitando a precisão", () => {
    expect(formatWatchedAt("2020-08-01", "month")).toBe("Assistiu ago/2020");
    expect(formatWatchedAt("2020-01-01", "year")).toBe("Assistiu 2020");
    expect(formatWatchedAt("2020-08-09", "day")).toBe("Assistiu 09/08/2020");
    expect(parseWatchedParts("2020-08-09", "day")).toEqual({
      year: 2020,
      month: 8,
      day: 9,
      precision: "day",
    });
  });
});
