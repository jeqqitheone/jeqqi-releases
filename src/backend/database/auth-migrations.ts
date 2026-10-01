import { sqlite } from "https://esm.town/v/std/sqlite";

export async function runAuthMigrations() {
  await sqlite.execute(`
    CREATE TABLE IF NOT EXISTS studiokare_users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  await sqlite.execute(`
    CREATE TABLE IF NOT EXISTS studiokare_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES studiokare_users(id),
      expires_at TEXT NOT NULL
    )
  `);

  await sqlite.execute(`
    CREATE TABLE IF NOT EXISTS studiokare_magic_links (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL
    )
  `);

  await sqlite.execute(`
    CREATE TABLE IF NOT EXISTS studiokare_owner_tokens (
      owner_token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES studiokare_users(id),
      linked_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  // Add user_id to magic_links for email-change tokens (nullable; null = login token)
  try {
    await sqlite.execute(`ALTER TABLE studiokare_magic_links ADD COLUMN user_id TEXT REFERENCES studiokare_users(id)`);
  } catch (_) {}

  try {
    await sqlite.execute(`CREATE INDEX IF NOT EXISTS idx_studiokare_sessions_user ON studiokare_sessions(user_id)`);
  } catch (_) {}

  try {
    await sqlite.execute(`CREATE INDEX IF NOT EXISTS idx_studiokare_owner_tokens_user ON studiokare_owner_tokens(user_id)`);
  } catch (_) {}
}
