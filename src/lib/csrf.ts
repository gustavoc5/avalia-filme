function requestHosts(request: Request): Set<string> {
  const hosts = new Set<string>();
  const add = (raw: string | null | undefined) => {
    if (!raw) return;
    const host = raw.split(",")[0]?.trim().toLowerCase();
    if (host) hosts.add(host);
  };

  try {
    add(new URL(request.url).host);
  } catch {
    // ignore malformed request URL
  }
  add(request.headers.get("host"));
  add(request.headers.get("x-forwarded-host"));
  return hosts;
}

function hostFromUrl(value: string): string | null {
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return null;
  }
}

function originHostMatches(request: Request): boolean {
  const hosts = requestHosts(request);
  const origin = request.headers.get("origin");
  if (origin == null || origin === "" || origin === "null") return false;
  const host = hostFromUrl(origin);
  return host != null && hosts.has(host);
}

/**
 * True when the mutation is same-origin / same host.
 * Origin host match wins even if Sec-Fetch-Site is same-site or none
 * (common on Android Chrome PWA / Custom Tab).
 */
export function isTrustedMutationOrigin(request: Request): boolean {
  const site = (request.headers.get("sec-fetch-site") ?? "").toLowerCase();
  if (site === "same-origin") return true;

  // Prefer Origin: valid for installed PWA fetches that send same-site/none.
  if (originHostMatches(request)) return true;

  if (site === "cross-site") return false;

  const referer = request.headers.get("referer");
  if (referer) {
    const hosts = requestHosts(request);
    const host = hostFromUrl(referer);
    return host != null && hosts.has(host);
  }

  return false;
}

/** Soft CSRF check for cookie-less honor-based writes. */
export function assertSameSiteMutation(request: Request): Response | null {
  if (isTrustedMutationOrigin(request)) return null;
  return Response.json({ error: "origem inválida" }, { status: 403 });
}
