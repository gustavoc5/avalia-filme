import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const ADVISORY_KEY = 7272741;
const LOCK_RETRIES = 48; // ~2 minutes of polling
const LOCK_RETRY_MS = 2_500;
const DDL_RETRIES = 6;
const DDL_RETRY_MS = 2_500;

const RATING_EXTRAS_DDL = `
alter table ratings add column if not exists watched_at date;
alter table ratings add column if not exists watched_precision text;
alter table ratings add column if not exists rewatch_worth text;
alter table ratings add column if not exists emotion_tags text[] not null default '{}'::text[];
create index if not exists ratings_watched_at_idx on ratings (watched_at desc nulls last);
`;

const files = (await readdir("migrations").catch(() => []))
  .filter((f) => f.endsWith(".sql"))
  .sort();

const { url, label } = pickConnectionUrl();
if (!url || files.length === 0) {
  console.log("migrate: nothing to do");
  process.exit(0);
}

console.log(`migrate: using ${label} connection`);

const client = new pg.Client({
  connectionString: url,
  connectionTimeoutMillis: 30_000,
});

let locked = false;

try {
  await client.connect();
  await client.query("set client_encoding to 'UTF8'");
  await client.query("set idle_in_transaction_session_timeout = '180s'");
  await client.query("set lock_timeout = '0'");
  await client.query("set statement_timeout = '0'");

  locked = await acquireAdvisoryLock(client);
  if (!locked) {
    // Never soft-skip with zero DDL: heal the columns ratings needs, then
    // let the build finish. Full file migrate retries on the next deploy.
    console.warn(
      "migrate: advisory lock busy after retries; ensuring rating extras DDL without mutex",
    );
    await ensureRatingExtras(client);
    console.warn(
      "migrate: columns ensured; full schema_migrations retry on next deploy",
    );
    process.exit(0);
  }

  await client.query("set lock_timeout = '120s'");
  await client.query("set statement_timeout = '180s'");

  await client.query(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
  );

  const done = new Set(
    (await client.query("select name from schema_migrations")).rows.map(
      (r) => r.name,
    ),
  );
  const pending = files.filter((f) => !done.has(f));
  console.log(
    pending.length === 0
      ? "migrate: no pending files"
      : `migrate: pending ${pending.join(", ")}`,
  );

  for (const file of pending) {
    await applyMigrationWithRetries(client, file);
  }

  // Belt-and-suspenders: guarantee rating extras exist even if an older
  // recorded 005/006 was a no-op or partial soft-skip left drift.
  await ensureRatingExtras(client);

  console.log("migrate: done");
} catch (error) {
  console.error(`migrate: fatal: ${errorMessage(error)}`);
  // Always attempt column ensure so the next runtime request can succeed.
  try {
    await ensureRatingExtras(client);
    console.warn("migrate: rating extras ensured after failure");
  } catch (ensureError) {
    console.error(
      `migrate: could not ensure rating extras: ${errorMessage(ensureError)}`,
    );
  }
  process.exit(1);
} finally {
  try {
    if (locked) {
      await client.query("select pg_advisory_unlock($1)", [ADVISORY_KEY]);
    }
  } catch {
    // ignore
  }
  await client.end().catch(() => undefined);
}

function pickConnectionUrl() {
  const pooled = process.env.DATABASE_URL?.trim() ?? "";
  const unpooled = process.env.DATABASE_URL_UNPOOLED?.trim() ?? "";
  if (unpooled) {
    return { url: unpooled, label: "DATABASE_URL_UNPOOLED" };
  }
  if (!pooled) {
    return { url: "", label: "none" };
  }
  if (isNeonPoolerUrl(pooled)) {
    const derived = deriveNeonUnpooledUrl(pooled);
    if (derived && derived !== pooled) {
      console.warn(
        "migrate: DATABASE_URL is Neon pooler; derived direct host for DDL (set DATABASE_URL_UNPOOLED to pin this)",
      );
      return { url: derived, label: "DATABASE_URL→unpooled(derived)" };
    }
    console.warn(
      "migrate: DATABASE_URL looks pooled and could not derive direct host; DDL may fight the pooler",
    );
    return { url: pooled, label: "DATABASE_URL (pooled)" };
  }
  return { url: pooled, label: "DATABASE_URL" };
}

function isNeonPoolerUrl(value) {
  try {
    const host = new URL(value).hostname;
    return host.includes("-pooler.") || host.startsWith("pooler.");
  } catch {
    return value.includes("-pooler.");
  }
}

/** Neon: ep-xxx-pooler.region → ep-xxx.region for session/DDL. */
function deriveNeonUnpooledUrl(value) {
  try {
    const u = new URL(value);
    if (!u.hostname.includes("-pooler.")) return value;
    u.hostname = u.hostname.replace("-pooler.", ".");
    return u.toString();
  } catch {
    return value.replace("-pooler.", ".");
  }
}

async function acquireAdvisoryLock(client) {
  for (let attempt = 1; attempt <= LOCK_RETRIES; attempt++) {
    const result = await client.query(
      "select pg_try_advisory_lock($1) as ok",
      [ADVISORY_KEY],
    );
    if (result.rows[0]?.ok) {
      console.log(`migrate: advisory lock acquired (attempt ${attempt})`);
      return true;
    }
    console.warn(
      `migrate: advisory lock busy (attempt ${attempt}/${LOCK_RETRIES}); waiting ${LOCK_RETRY_MS}ms`,
    );
    await sleep(LOCK_RETRY_MS);
  }
  return false;
}

async function applyMigrationWithRetries(client, file) {
  const sql = await readFile(`migrations/${file}`, "utf8");
  let lastError;

  for (let attempt = 1; attempt <= DDL_RETRIES; attempt++) {
    await client.query("begin");
    try {
      await client.query(sql);
      await client.query("insert into schema_migrations (name) values ($1)", [
        file,
      ]);
      await client.query("commit");
      console.log(`migrate: applied ${file}`);
      return;
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      lastError = error;
      if (isLockTimeout(error) && attempt < DDL_RETRIES) {
        console.warn(
          `migrate: ${file} lock timeout (attempt ${attempt}/${DDL_RETRIES}); retrying in ${DDL_RETRY_MS}ms`,
        );
        await sleep(DDL_RETRY_MS);
        continue;
      }
      console.error(`migrate: failed ${file}: ${errorMessage(error)}`);
      throw error;
    }
  }

  throw lastError;
}

async function ensureRatingExtras(client) {
  await client.query("set lock_timeout = '120s'");
  await client.query(RATING_EXTRAS_DDL);
  console.log("migrate: rating extras columns ensured");
}

function isLockTimeout(error) {
  const code = error && typeof error === "object" ? error.code : undefined;
  const message = errorMessage(error).toLowerCase();
  return (
    code === "55P03" ||
    message.includes("lock timeout") ||
    message.includes("canceling statement due to lock timeout")
  );
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
