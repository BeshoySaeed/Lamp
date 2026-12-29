import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
let connection: DatabaseSync | undefined;
export function localStore() {
  if (connection) return connection;
  const dir = process.env.VESPER_DATA_DIR ?? join(process.cwd(), ".data");
  mkdirSync(dir, { recursive: true });
  connection = new DatabaseSync(join(dir, "preview.sqlite"));
  connection.exec(
    "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS records (key TEXT PRIMARY KEY, value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, hits INTEGER NOT NULL);",
  );
  return connection;
}
