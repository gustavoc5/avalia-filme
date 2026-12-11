import { describe, expect, it } from "vitest";
import {
  isEveryone,
  metricsHref,
  parsePeople,
  parsePeriod,
  peopleScopeLabel,
  togglePersonInFilter,
} from "@/lib/metrics-shared";

describe("parsePeople", () => {
  it("aceita um ou vários ids", () => {
    expect(parsePeople(undefined)).toEqual([]);
    expect(parsePeople("todos")).toEqual([]);
    expect(parsePeople("amanda")).toEqual(["amanda"]);
    expect(parsePeople("amanda,ana-clara")).toEqual(["amanda", "ana-clara"]);
    expect(parsePeople(["gustavo", "amanda"])).toEqual(["amanda", "gustavo"]);
  });

  it("ignora inválidos e ordena pelo trio", () => {
    expect(parsePeople("gustavo,fake,ana-clara")).toEqual([
      "ana-clara",
      "gustavo",
    ]);
  });
});

describe("togglePersonInFilter", () => {
  it("parte do grupo e seleciona só uma", () => {
    expect(togglePersonInFilter([], "amanda")).toEqual(["amanda"]);
  });

  it("adiciona e remove pessoas", () => {
    expect(togglePersonInFilter(["amanda"], "ana-clara")).toEqual([
      "amanda",
      "ana-clara",
    ]);
    expect(togglePersonInFilter(["amanda", "ana-clara"], "amanda")).toEqual([
      "ana-clara",
    ]);
  });

  it("marcar as três volta para todos", () => {
    expect(
      togglePersonInFilter(["amanda", "ana-clara"], "gustavo"),
    ).toEqual([]);
  });
});

describe("metricsHref", () => {
  it("serializa várias pessoas", () => {
    expect(metricsHref({})).toBe("/metricas");
    expect(metricsHref({ quem: "amanda" })).toBe("/metricas?quem=amanda");
    expect(
      metricsHref({ periodo: "mes", quem: ["amanda", "ana-clara"] }),
    ).toBe("/metricas?periodo=mes&quem=amanda%2Cana-clara");
    expect(metricsHref({ quem: ["amanda", "ana-clara", "gustavo"] })).toBe(
      "/metricas",
    );
  });
});

describe("peopleScopeLabel", () => {
  it("formata um, dois e grupo", () => {
    expect(peopleScopeLabel([])).toBe("Ranking e hábitos do grupo");
    expect(peopleScopeLabel(["amanda"])).toBe("Hábitos de Amanda");
    expect(peopleScopeLabel(["amanda", "ana-clara"])).toBe(
      "Hábitos de Amanda e Ana Clara",
    );
  });
});

describe("isEveryone", () => {
  it("trata vazio e trio completo", () => {
    expect(isEveryone([])).toBe(true);
    expect(isEveryone(["amanda", "ana-clara", "gustavo"])).toBe(true);
    expect(isEveryone(["amanda"])).toBe(false);
  });
});

describe("parsePeriod", () => {
  it("default tudo", () => {
    expect(parsePeriod(null)).toBe("tudo");
    expect(parsePeriod("semana")).toBe("semana");
  });
});
