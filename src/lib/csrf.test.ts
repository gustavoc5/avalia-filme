import { describe, expect, it } from "vitest";
import {
  assertSameSiteMutation,
  isTrustedMutationOrigin,
} from "@/lib/csrf";

const APP = "https://movie-box.netlify.app/api/comments";

function req(
  headers: Record<string, string>,
  url = APP,
): Request {
  return new Request(url, {
    method: "POST",
    headers,
  });
}

describe("isTrustedMutationOrigin", () => {
  it("aceita Sec-Fetch-Site same-origin", () => {
    expect(
      isTrustedMutationOrigin(req({ "sec-fetch-site": "same-origin" })),
    ).toBe(true);
  });

  it("aceita Origin do mesmo host mesmo com same-site ou none (PWA Android)", () => {
    expect(
      isTrustedMutationOrigin(
        req({
          "sec-fetch-site": "none",
          origin: "https://movie-box.netlify.app",
        }),
      ),
    ).toBe(true);
    expect(
      isTrustedMutationOrigin(
        req({
          "sec-fetch-site": "same-site",
          origin: "https://movie-box.netlify.app",
        }),
      ),
    ).toBe(true);
  });

  it("rejeita cross-site e Origin de outro host", () => {
    expect(
      isTrustedMutationOrigin(
        req({
          "sec-fetch-site": "cross-site",
          origin: "https://evil.example",
        }),
      ),
    ).toBe(false);
    expect(
      isTrustedMutationOrigin(
        req({
          "sec-fetch-site": "same-site",
          origin: "https://other.netlify.app",
        }),
      ),
    ).toBe(false);
  });

  it("quando Sec-Fetch-Site falta, exige Origin do mesmo host", () => {
    expect(
      isTrustedMutationOrigin(req({ origin: "https://evil.example" })),
    ).toBe(false);
    expect(
      isTrustedMutationOrigin(
        req({ origin: "https://movie-box.netlify.app" }),
      ),
    ).toBe(true);
    expect(
      isTrustedMutationOrigin(
        req({
          origin: "https://movie-box.netlify.app",
          host: "movie-box.netlify.app",
        }),
      ),
    ).toBe(true);
  });

  it("aceita Referer do mesmo host quando não há Origin", () => {
    expect(
      isTrustedMutationOrigin(
        req({ referer: "https://movie-box.netlify.app/filme/550" }),
      ),
    ).toBe(true);
    expect(
      isTrustedMutationOrigin(
        req({ referer: "https://evil.example/filme/550" }),
      ),
    ).toBe(false);
  });

  it("rejeita Origin null / ausente sem Referer confiável", () => {
    expect(isTrustedMutationOrigin(req({}))).toBe(false);
    expect(isTrustedMutationOrigin(req({ origin: "null" }))).toBe(false);
    expect(isTrustedMutationOrigin(req({ origin: "" }))).toBe(false);
  });

  it("respeita x-forwarded-host (proxy Netlify)", () => {
    expect(
      isTrustedMutationOrigin(
        req(
          {
            origin: "https://movie-box.netlify.app",
            host: "localhost:3000",
            "x-forwarded-host": "movie-box.netlify.app",
          },
          "http://localhost:3000/api/comments",
        ),
      ),
    ).toBe(true);
  });
});

describe("assertSameSiteMutation", () => {
  it("retorna null quando a origem é confiável", () => {
    expect(
      assertSameSiteMutation(req({ "sec-fetch-site": "same-origin" })),
    ).toBeNull();
  });

  it("responde 403 com mensagem quando a origem é inválida", async () => {
    const blocked = assertSameSiteMutation(
      req({ origin: "https://evil.example" }),
    );
    expect(blocked).not.toBeNull();
    expect(blocked?.status).toBe(403);
    await expect(blocked?.json()).resolves.toEqual({
      error: "origem inválida",
    });
  });
});
