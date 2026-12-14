import {
  sendNotification as webPushSend,
  setVapidDetails,
} from "web-push";
import { sql } from "@/lib/db";
import { PROFILES, type ProfileId } from "@/lib/profiles";

export type PushSubscriptionRow = {
  id: number;
  profile_id: string;
  endpoint: string;
  keys: { p256dh: string; auth: string } | string;
  user_agent: string | null;
  created_at: string | Date;
  updated_at: string | Date;
};

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  renotify?: boolean;
};

function vapidConfig(): {
  publicKey: string;
  privateKey: string;
  subject: string;
} | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() ?? "";
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() ?? "";
  let subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:movie-box@localhost";
  // Netlify users often paste a bare email; web-push requires a URL.
  if (subject && !/^[a-z][a-z0-9+.-]*:/i.test(subject)) {
    subject = `mailto:${subject}`;
  }
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject };
}

export function getVapidPublicKey(): string | null {
  return vapidConfig()?.publicKey ?? null;
}

function parseKeys(
  raw: PushSubscriptionRow["keys"],
): { p256dh: string; auth: string } | null {
  try {
    const obj =
      typeof raw === "string"
        ? (JSON.parse(raw) as { p256dh?: string; auth?: string })
        : raw;
    if (!obj?.p256dh || !obj?.auth) return null;
    return { p256dh: String(obj.p256dh), auth: String(obj.auth) };
  } catch {
    return null;
  }
}

async function deleteByEndpoint(endpoint: string): Promise<void> {
  await sql(`delete from push_subscriptions where endpoint = $1`, [endpoint]);
}

export async function sendPushToProfiles(
  profileIds: string[],
  payload: PushPayload,
): Promise<{ attempted: number; sent: number; failed: number }> {
  const unique = [...new Set(profileIds.filter(Boolean))];
  if (unique.length === 0) {
    return { attempted: 0, sent: 0, failed: 0 };
  }

  const vapid = vapidConfig();
  if (!vapid) {
    console.warn("push: VAPID keys missing; skip send");
    return { attempted: 0, sent: 0, failed: 0 };
  }

  setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  const rows = await sql<PushSubscriptionRow>(
    `select * from push_subscriptions
     where profile_id = any($1::text[])`,
    [unique],
  );

  console.info(
    `push: targets=${unique.join(",")} subscriptions=${rows.length} tag=${payload.tag ?? ""}`,
  );

  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || "/",
    tag: payload.tag || "movie-box",
    renotify: payload.renotify ?? false,
  });

  let sent = 0;
  let failed = 0;

  await Promise.all(
    rows.map(async (row) => {
      const keys = parseKeys(row.keys);
      if (!keys) {
        await deleteByEndpoint(row.endpoint);
        failed += 1;
        return;
      }
      try {
        await webPushSend(
          {
            endpoint: row.endpoint,
            keys,
          },
          body,
          { TTL: 60 * 60 * 12 },
        );
        sent += 1;
      } catch (error: unknown) {
        const status =
          error && typeof error === "object" && "statusCode" in error
            ? Number((error as { statusCode?: number }).statusCode)
            : 0;
        const message =
          error instanceof Error ? error.message : String(error);
        console.error(
          `push send failed status=${status} profile=${row.profile_id}:`,
          message,
        );
        if (status === 404 || status === 410) {
          await deleteByEndpoint(row.endpoint);
        }
        failed += 1;
      }
    }),
  );

  return { attempted: rows.length, sent, failed };
}

export async function notifyRatingActivity(opts: {
  authorId: ProfileId;
  authorName: string;
  tmdbId: number;
  title: string;
  watchedWith: string[];
  /** create = nova nota / upsert via POST; update = só companheiros */
  mode: "create" | "update";
}): Promise<void> {
  const { authorId, authorName, tmdbId, title, watchedWith, mode } = opts;

  type Target = {
    profileId: string;
    payload: PushPayload;
  };
  const byProfile = new Map<string, Target>();

  if (mode === "create") {
    for (const p of PROFILES) {
      if (p.id === authorId) continue;
      byProfile.set(p.id, {
        profileId: p.id,
        payload: {
          title: "Movie Box",
          body: `${authorName} avaliou ${title}`,
          url: `/filme/${tmdbId}`,
          tag: `rating-${tmdbId}-${authorId}`,
          renotify: true,
        },
      });
    }
  }

  const companions = watchedWith.filter((id) => id && id !== authorId);
  if (companions.length > 0) {
    const already = await sql<{ user_sub: string }>(
      `select user_sub from ratings
       where tmdb_id = $1 and user_sub = any($2::text[])`,
      [tmdbId, companions],
    );
    const rated = new Set(already.map((r) => r.user_sub));
    for (const id of companions) {
      if (rated.has(id)) continue;
      byProfile.set(id, {
        profileId: id,
        payload: {
          title: "A avaliar",
          body: `${authorName} marcou que viu ${title} com você`,
          url: `/filme/${tmdbId}#avaliar`,
          tag: `cowatch-${tmdbId}-${id}`,
          renotify: true,
        },
      });
    }
  }

  const targets = [...byProfile.values()];
  if (targets.length === 0) return;

  await Promise.all(
    targets.map((t) => sendPushToProfiles([t.profileId], t.payload)),
  );
}
