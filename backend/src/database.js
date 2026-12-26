import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import pg from "pg";

const schema = `
CREATE TABLE IF NOT EXISTS huntboard_jobs (
  id TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL,
  record TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS huntboard_profile (
  id TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL,
  record TEXT NOT NULL
);`;

export async function connectDatabase({
  databaseUrl,
  dbPath = "./data/huntboard.sqlite",
} = {}) {
  if (databaseUrl) {
    const pool = new pg.Pool({ connectionString: databaseUrl });
    await pool.query(schema);
    return {
      prepare(sql) {
        const query = sql.replace(
          /\?/g,
          (() => {
            let n = 0;
            return () => "$" + ++n;
          })(),
        );
        const bind = (...args) => ({
          bind,
          first: async () => (await pool.query(query, args)).rows[0],
          all: async () => ({ results: (await pool.query(query, args)).rows }),
          run: async () => ({
            meta: { changes: (await pool.query(query, args)).rowCount },
          }),
        });
        return bind();
      },
      close: () => pool.end(),
    };
  }
  if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec(schema);
  return {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      const bind = (...args) => ({
        bind,
        first: () => stmt.get(...args),
        all: () => ({ results: stmt.all(...args) }),
        run: () => ({ meta: { changes: Number(stmt.run(...args).changes) } }),
      });
      return bind();
    },
    close: () => sqlite.close(),
  };
}
