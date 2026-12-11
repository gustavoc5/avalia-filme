import { describe, expect, it } from "vitest";
import {
  companionsLabel,
  normalizeWatchedWith,
} from "@/lib/profiles";

describe("normalizeWatchedWith", () => {
  it("aceita ids do trio e remove self e duplicatas", () => {
    expect(
      normalizeWatchedWith(
        ["ana-clara", "gustavo", "ana-clara", "fake", "amanda"],
        "gustavo",
      ),
    ).toEqual(["ana-clara", "amanda"]);
  });

  it("rejeita valores inválidos", () => {
    expect(normalizeWatchedWith(null, "gustavo")).toEqual([]);
    expect(normalizeWatchedWith("ana-clara", "gustavo")).toEqual([]);
  });
});

describe("companionsLabel", () => {
  it("formata um, dois e três nomes", () => {
    expect(companionsLabel(["ana-clara"])).toBe("com Ana Clara");
    expect(companionsLabel(["ana-clara", "amanda"])).toBe(
      "com Ana Clara e Amanda",
    );
    expect(companionsLabel(["ana-clara", "amanda", "gustavo"])).toBe(
      "com Ana Clara, Amanda e Gustavo",
    );
  });

  it("retorna null para vazio", () => {
    expect(companionsLabel([])).toBeNull();
    expect(companionsLabel(null)).toBeNull();
  });
});
