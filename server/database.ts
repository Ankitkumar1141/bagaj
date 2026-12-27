import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

export function openDatabase(dir: string) {
  const db = new DatabaseSync(join(dir, "bagaj.db"));
  db.exec("PRAGMA busy_timeout=5000");
  // Keep the rollback journal: backups copy the data folder directly.
  return db;
}

export function migrate(db: DatabaseSync) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)",
  );
  const directory = join(process.cwd(), "worker/migrations");
  for (const name of readdirSync(directory)
    .filter((file) => file.endsWith(".sql"))
    .sort()) {
    if (db.prepare("SELECT 1 FROM d1_migrations WHERE name=?").get(name)) continue;
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(readFileSync(join(directory, name), "utf8"));
      db.prepare("INSERT INTO d1_migrations(name) VALUES(?)").run(name);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
}
