/** Soft CSRF check for cookie-less honor-based writes. */
export function assertSameSiteMutation(request: Request): Response | null {
  const site = (request.headers.get("sec-fetch-site") ?? "").toLowerCase();
  if (site === "same-origin" || site === "none" || site === "") {
    if (site === "") {
      const origin = request.headers.get("origin");
      if (origin == null || origin === "null" || origin === "") {
        return Response.json({ error: "origem inválida" }, { status: 403 });
      }
    }
    return null;
  }
  return Response.json({ error: "origem inválida" }, { status: 403 });
}
