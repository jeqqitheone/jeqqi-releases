import { sqlite } from "https://esm.town/v/std/sqlite";

export async function getUserPreferences(userId: string): Promise<Record<string, string>> {
  const result = await sqlite.execute({
    sql: "SELECT key, value FROM studiokare_user_preferences WHERE user_id = ?",
    args: [userId],
  });
  const prefs: Record<string, string> = {};
  const cols = result.columns;
  for (const row of result.rows) {
    const key = row[cols.indexOf("key")] as string;
    const value = row[cols.indexOf("value")] as string;
    prefs[key] = value;
  }
  return prefs;
}

export async function setUserPreferences(userId: string, prefs: Record<string, string>): Promise<void> {
  for (const [key, value] of Object.entries(prefs)) {
    await sqlite.execute({
      sql: `INSERT INTO studiokare_user_preferences (user_id, key, value, updated_at)
            VALUES (?, ?, ?, datetime('now'))
            ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      args: [userId, key, value],
    });
  }
}

export async function deleteUserPreferences(userId: string): Promise<void> {
  await sqlite.execute({
    sql: "DELETE FROM studiokare_user_preferences WHERE user_id = ?",
    args: [userId],
  });
}
