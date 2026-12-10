import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import {
  ensureRatingExtrasSchema,
  ensureRatingLikesSchema,
} from "@/lib/schema-ensure";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const cache = globalThis as unknown as {
  dbPool?: pg.Pool;
  dbLocal?: Promise<PGlite>;
  dbPoolReady?: Promise<pg.Pool>;
};

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    const pool = await getPool();
    return (await pool.query(text, params)).rows as T[];
  }
  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  return (await (await cache.dbLocal).query<T>(text, params)).rows;
}

async function getPool(): Promise<pg.Pool> {
  cache.dbPoolReady ??= (async () => {
    cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    // Heal schema if Netlify migrate soft-skipped / lock-contended.
    await ensureRatingExtrasSchema(cache.dbPool);
    await ensureRatingLikesSchema(cache.dbPool);
    return cache.dbPool;
  })().catch((error: unknown) => {
    cache.dbPoolReady = undefined;
    throw error;
  });
  return cache.dbPoolReady;
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite(process.env.NODE_ENV === "production" ? undefined : ".pglite");
  try {
    await db.exec(
      "create table if not exists schema_migrations (name text primary key)",
    );
    const done = new Set(
      (
        await db.query<{ name: string }>("select name from schema_migrations")
      ).rows.map((r) => r.name),
    );
    const files = (await readdir("migrations").catch(() => []))
      .filter((f) => f.endsWith(".sql"))
      .sort();
    for (const file of files.filter((f) => !done.has(f))) {
      const migration = await readFile(`migrations/${file}`, "utf8");
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query("insert into schema_migrations (name) values ($1)", [file]);
      });
    }
    return db;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}
