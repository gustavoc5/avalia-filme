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

/** True when the mutation is same-origin (or Origin/Referer matches this host). */
export function isTrustedMutationOrigin(request: Request): boolean {
  const site = (request.headers.get("sec-fetch-site") ?? "").toLowerCase();
  if (site === "same-origin") return true;
  // none = user-initiated navigation; not a same-origin fetch of JSON.
  if (site === "cross-site" || site === "same-site" || site === "none") {
    return false;
  }

  const hosts = requestHosts(request);
  const origin = request.headers.get("origin");
  if (origin != null && origin !== "" && origin !== "null") {
    const host = hostFromUrl(origin);
    return host != null && hosts.has(host);
  }

  const referer = request.headers.get("referer");
  if (referer) {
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
