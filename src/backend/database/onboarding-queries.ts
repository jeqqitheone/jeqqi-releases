import { sqlite } from "https://esm.town/v/std/sqlite";

export async function getOnboarding(identifier: string): Promise<Record<string, unknown>> {
  const result = await sqlite.execute({
    sql: "SELECT data FROM thirdtime_onboarding WHERE identifier = ?",
    args: [identifier],
  });
  if (result.rows.length === 0) return {};
  const raw = result.rows[0][result.columns.indexOf("data")] as string;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export async function saveOnboarding(identifier: string, data: Record<string, unknown>): Promise<void> {
  await sqlite.execute({
    sql: `INSERT INTO thirdtime_onboarding (identifier, data, updated_at)
          VALUES (?, ?, datetime('now'))
          ON CONFLICT(identifier) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    args: [identifier, JSON.stringify(data)],
  });
}

export async function mergeOnboarding(fromIdentifier: string, toIdentifier: string): Promise<void> {
  const [fromData, toData] = await Promise.all([
    getOnboarding(fromIdentifier),
    getOnboarding(toIdentifier),
  ]);
  // Merge: keep existing toData entries, add any from fromData that don't exist yet
  const merged = { ...fromData, ...toData };
  if (Object.keys(merged).length > 0) {
    await saveOnboarding(toIdentifier, merged);
  }
  // Clean up the old record
  await sqlite.execute({
    sql: "DELETE FROM thirdtime_onboarding WHERE identifier = ?",
    args: [fromIdentifier],
  });
}
