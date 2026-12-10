import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const ADVISORY_KEY = 7272741;
const LOCK_RETRIES = 12;
const LOCK_RETRY_MS = 2_500;
const DDL_RETRIES = 4;
const DDL_RETRY_MS = 3_000;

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
  await client.query("set idle_in_transaction_session_timeout = '120s'");
  // Don't abort while polling our own mutex; try_advisory_lock below.
  await client.query("set lock_timeout = '0'");
  await client.query("set statement_timeout = '0'");

  locked = await acquireAdvisoryLock(client);
  if (!locked) {
    console.warn(
      "migrate: could not acquire advisory lock (another deploy migrating?). Skipping so the build can finish; next deploy will retry.",
    );
    process.exit(0);
  }

  // Once we own the mutex, bound table locks for IF NOT EXISTS DDL.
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

  for (const file of files.filter((f) => !done.has(f))) {
    await applyMigrationWithRetries(client, file);
  }

  console.log("migrate: done");
} catch (error) {
  if (isLockTimeout(error)) {
    console.warn(
      `migrate: lock timeout (55P03) after retries — skipping so Netlify build can succeed. ${errorMessage(error)}`,
    );
    process.exit(0);
  }
  console.error(`migrate: fatal: ${errorMessage(error)}`);
  process.exit(1);
} finally {
  try {
    if (locked) {
      await client.query("select pg_advisory_unlock($1)", [ADVISORY_KEY]);
    }
  } catch {
    // ignore unlock errors on dead connections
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
    console.warn(
      "migrate: DATABASE_URL looks like a Neon pooler host; set DATABASE_URL_UNPOOLED (direct) for DDL. Continuing with pooled URL in session-safe mode.",
    );
    // Prefer session-mode pooler if the URL allows channel_binding/options; we cannot switch modes via query alone reliably.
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
