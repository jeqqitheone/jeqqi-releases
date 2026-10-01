import { sqlite } from "https://esm.town/v/std/sqlite";

export async function getConfig(): Promise<Record<string, string>> {
  const result = await sqlite.execute("SELECT key, value FROM thirdtime_app_config");
  const cols = result.columns;
  const config: Record<string, string> = {};
  for (const row of result.rows) {
    const key = row[cols.indexOf("key")] as string;
    const value = row[cols.indexOf("value")] as string;
    config[key] = value;
  }
  return config;
}

export async function setConfig(key: string, value: string): Promise<void> {
  await sqlite.execute({
    sql: "INSERT INTO thirdtime_app_config (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    args: [key, value],
  });
}
