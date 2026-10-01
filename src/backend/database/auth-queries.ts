import { sqlite } from "https://esm.town/v/std/sqlite";
import type { StudioKareSession, StudioKareUser } from "../../shared/auth-types.ts";

// ---- Users ----

export async function getUserByEmail(email: string): Promise<StudioKareUser | null> {
  const result = await sqlite.execute({
    sql: "SELECT id, email, created_at FROM studiokare_users WHERE email = ?",
    args: [email],
  });
  if (result.rows.length === 0) return null;
  const row = result.rows[0];
  const cols = result.columns;
  const col = (name: string) => row[cols.indexOf(name)];
  return {
    id: col("id") as string,
    email: col("email") as string,
    createdAt: col("created_at") as string,
  };
}

export async function getUserById(id: string): Promise<StudioKareUser | null> {
  const result = await sqlite.execute({
    sql: "SELECT id, email, created_at FROM studiokare_users WHERE id = ?",
    args: [id],
  });
  if (result.rows.length === 0) return null;
  const row = result.rows[0];
  const cols = result.columns;
  const col = (name: string) => row[cols.indexOf(name)];
  return {
    id: col("id") as string,
    email: col("email") as string,
    createdAt: col("created_at") as string,
  };
}

export async function createUser(id: string, email: string): Promise<StudioKareUser> {
  await sqlite.execute({
    sql: "INSERT INTO studiokare_users (id, email) VALUES (?, ?)",
    args: [id, email],
  });
  return { id, email, createdAt: new Date().toISOString() };
}

// ---- Sessions ----

export async function createSessionRecord(sessionId: string, userId: string, expiresAt: Date): Promise<void> {
  await sqlite.execute({
    sql: "INSERT INTO studiokare_sessions (id, user_id, expires_at) VALUES (?, ?, ?)",
    args: [sessionId, userId, expiresAt.toISOString()],
  });
}

export async function getSessionRecord(
  sessionId: string,
): Promise<{ session: StudioKareSession; user: StudioKareUser } | null> {
  const result = await sqlite.execute({
    sql: `SELECT s.id, s.user_id, s.expires_at, u.email, u.created_at
          FROM studiokare_sessions s
          JOIN studiokare_users u ON s.user_id = u.id
          WHERE s.id = ?`,
    args: [sessionId],
  });
  if (result.rows.length === 0) return null;
  const row = result.rows[0];
  const cols = result.columns;
  const col = (name: string) => row[cols.indexOf(name)];
  return {
    session: {
      id: col("id") as string,
      userId: col("user_id") as string,
      expiresAt: new Date(col("expires_at") as string),
    },
    user: {
      id: col("user_id") as string,
      email: col("email") as string,
      createdAt: col("created_at") as string,
    },
  };
}

export async function updateSessionExpiry(sessionId: string, expiresAt: Date): Promise<void> {
  await sqlite.execute({
    sql: "UPDATE studiokare_sessions SET expires_at = ? WHERE id = ?",
    args: [expiresAt.toISOString(), sessionId],
  });
}

export async function deleteSessionRecord(sessionId: string): Promise<void> {
  await sqlite.execute({
    sql: "DELETE FROM studiokare_sessions WHERE id = ?",
    args: [sessionId],
  });
}

// ---- Magic Links ----

export async function createMagicLinkRecord(id: string, email: string, expiresAt: Date, userId?: string): Promise<void> {
  await sqlite.execute({
    sql: "INSERT INTO studiokare_magic_links (id, email, expires_at, user_id) VALUES (?, ?, ?, ?)",
    args: [id, email, expiresAt.toISOString(), userId ?? null],
  });
}

export async function getMagicLinkRecord(id: string): Promise<{ email: string; expiresAt: Date; userId: string | null } | null> {
  const result = await sqlite.execute({
    sql: "SELECT email, expires_at, user_id FROM studiokare_magic_links WHERE id = ?",
    args: [id],
  });
  if (result.rows.length === 0) return null;
  const row = result.rows[0];
  const cols = result.columns;
  const col = (name: string) => row[cols.indexOf(name)];
  return {
    email: col("email") as string,
    expiresAt: new Date(col("expires_at") as string),
    userId: col("user_id") as string | null,
  };
}

export async function updateUserEmail(userId: string, newEmail: string): Promise<void> {
  await sqlite.execute({
    sql: "UPDATE studiokare_users SET email = ? WHERE id = ?",
    args: [newEmail, userId],
  });
}

export async function deleteMagicLinkRecord(id: string): Promise<void> {
  await sqlite.execute({
    sql: "DELETE FROM studiokare_magic_links WHERE id = ?",
    args: [id],
  });
}

// ---- Owner Token Linking ----

export async function linkOwnerToken(ownerToken: string, userId: string): Promise<void> {
  await sqlite.execute({
    sql: "INSERT OR IGNORE INTO studiokare_owner_tokens (owner_token, user_id) VALUES (?, ?)",
    args: [ownerToken, userId],
  });
}

export async function getOwnerTokensForUser(userId: string): Promise<string[]> {
  const result = await sqlite.execute({
    sql: "SELECT owner_token FROM studiokare_owner_tokens WHERE user_id = ?",
    args: [userId],
  });
  return result.rows.map((row) => row[0] as string);
}
