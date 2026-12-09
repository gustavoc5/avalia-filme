import { sql } from "@/lib/db";

export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<{ ok: true } | { ok: false; retryAfterSec: number }> {
  const now = Date.now();
  const resetAt = new Date(now + windowMs);

  const rows = await sql<{ hit_count: number; reset_at: string | Date }>(
    `insert into rate_limits (bucket_key, hit_count, reset_at)
     values ($1, 1, $2)
     on conflict (bucket_key) do update set
       hit_count = case
         when rate_limits.reset_at <= now() then 1
         else rate_limits.hit_count + 1
       end,
       reset_at = case
         when rate_limits.reset_at <= now() then excluded.reset_at
         else rate_limits.reset_at
       end
     returning hit_count, reset_at`,
    [key, resetAt.toISOString()],
  );

  const row = rows[0];
  if (!row) return { ok: true };
  if (row.hit_count > limit) {
    const end = new Date(row.reset_at).getTime();
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((end - now) / 1000)),
    };
  }
  return { ok: true };
}

export function clientKey(request: Request, route: string): string {
  const fwd = request.headers.get("x-forwarded-for");
  const ip = (
    fwd?.split(",")[0] ||
    request.headers.get("x-real-ip") ||
    "local"
  ).trim();
  return `${route}:${ip}`;
}
