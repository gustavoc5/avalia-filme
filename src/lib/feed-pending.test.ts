import { describe, expect, it } from "vitest";
import { buildPendingToRate, type FeedMovieInput } from "@/lib/feed";

function row(
  partial: Partial<FeedMovieInput> &
    Pick<FeedMovieInput, "id" | "user_sub" | "tmdb_id" | "title">,
): FeedMovieInput {
  return {
    user_name: partial.user_sub,
    rating: "4",
    summary: null,
    watched_at: null,
    watched_precision: null,
    rewatch_worth: null,
    emotion_tags: [],
    watched_with: [],
    created_at: "2026-01-01T12:00:00.000Z",
    poster_path: null,
    release_year: "2024",
    ...partial,
  };
}

describe("buildPendingToRate", () => {
  it("lista filme marcado para quem ainda não avaliou", () => {
    const tagged = [
      row({
        id: 1,
        user_sub: "gustavo",
        tmdb_id: 10,
        title: "Filme X",
        watched_with: ["ana-clara"],
      }),
    ];
    const pending = buildPendingToRate(tagged, "ana-clara", []);
    expect(pending).toHaveLength(1);
    expect(pending[0].tmdb_id).toBe(10);
    expect(pending[0].tagged_by[0].id).toBe("gustavo");
  });

  it("some quando a pessoa já avaliou", () => {
    const tagged = [
      row({
        id: 1,
        user_sub: "gustavo",
        tmdb_id: 10,
        title: "Filme X",
        watched_with: ["ana-clara"],
      }),
    ];
    const pending = buildPendingToRate(tagged, "ana-clara", [
      { user_sub: "ana-clara", tmdb_id: 10 },
    ]);
    expect(pending).toEqual([]);
  });

  it("agrega quem marcou o mesmo filme", () => {
    const tagged = [
      row({
        id: 1,
        user_sub: "gustavo",
        tmdb_id: 10,
        title: "Filme X",
        watched_with: ["amanda"],
        created_at: "2026-01-02T12:00:00.000Z",
      }),
      row({
        id: 2,
        user_sub: "ana-clara",
        tmdb_id: 10,
        title: "Filme X",
        watched_with: ["amanda"],
        created_at: "2026-01-01T12:00:00.000Z",
      }),
    ];
    const pending = buildPendingToRate(tagged, "amanda", []);
    expect(pending).toHaveLength(1);
    expect(pending[0].tagged_by.map((t) => t.id).sort()).toEqual([
      "ana-clara",
      "gustavo",
    ]);
  });
});
