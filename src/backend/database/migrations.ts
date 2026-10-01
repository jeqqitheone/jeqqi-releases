import { sqlite } from "https://esm.town/v/std/sqlite";

export async function runMigrations() {
  // 1. Create thirdtime_timer_states with all columns
  await sqlite.execute(`
    CREATE TABLE IF NOT EXISTS thirdtime_timer_states (
      user_id TEXT PRIMARY KEY,
      mode TEXT NOT NULL DEFAULT 'idle',
      work_start_time INTEGER,
      break_start_time INTEGER,
      saved_break_minutes REAL NOT NULL DEFAULT 0,
      break_fraction REAL NOT NULL DEFAULT 0.333,
      total_work_time REAL NOT NULL DEFAULT 0,
      total_break_time REAL NOT NULL DEFAULT 0,
      passphrase TEXT DEFAULT NULL,
      display_name TEXT DEFAULT NULL,
      session_intent TEXT DEFAULT NULL,
      session_started_at INTEGER DEFAULT NULL
    )
  `);

  // 2. Create thirdtime_session_history
  await sqlite.execute(`
    CREATE TABLE IF NOT EXISTS thirdtime_session_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_token TEXT NOT NULL,
      intent TEXT,
      work_time REAL NOT NULL,
      break_time REAL NOT NULL,
      started_at TEXT NOT NULL,
      ended_at TEXT NOT NULL,
      break_fraction REAL NOT NULL
    )
  `);

  // 3. Create thirdtime_app_config
  await sqlite.execute(`
    CREATE TABLE IF NOT EXISTS thirdtime_app_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);

  // 4. Create indexes on new tables
  try {
    await sqlite.execute(`CREATE INDEX IF NOT EXISTS idx_thirdtime_session_history_owner ON thirdtime_session_history(owner_token, ended_at DESC)`);
  } catch (_) {
    // Index already exists
  }

  // Deduplicate session history before creating unique index.
  // If duplicates exist, the unique index creation would silently fail in a try/catch,
  // causing ON CONFLICT upserts to never trigger — resulting in inflated history numbers.
  try {
    await sqlite.execute(`CREATE UNIQUE INDEX IF NOT EXISTS idx_thirdtime_session_history_session ON thirdtime_session_history(owner_token, started_at)`);
  } catch (_) {
    // Duplicates prevent unique index creation — deduplicate first
    await sqlite.execute(`
      CREATE TABLE thirdtime_session_history_dedup AS
        SELECT MIN(id) as id, owner_token, intent, MAX(work_time) as work_time,
               MAX(break_time) as break_time, started_at,
               MAX(ended_at) as ended_at, break_fraction
        FROM thirdtime_session_history
        GROUP BY owner_token, started_at
    `);
    await sqlite.execute(`DROP TABLE thirdtime_session_history`);
    await sqlite.execute(`
      CREATE TABLE thirdtime_session_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        owner_token TEXT NOT NULL,
        intent TEXT,
        work_time REAL NOT NULL,
        break_time REAL NOT NULL,
        started_at TEXT NOT NULL,
        ended_at TEXT NOT NULL,
        break_fraction REAL NOT NULL
      )
    `);
    await sqlite.execute(`
      INSERT INTO thirdtime_session_history (owner_token, intent, work_time, break_time, started_at, ended_at, break_fraction)
        SELECT owner_token, intent, work_time, break_time, started_at, ended_at, break_fraction
        FROM thirdtime_session_history_dedup
    `);
    await sqlite.execute(`DROP TABLE thirdtime_session_history_dedup`);
    // Now create the indexes on the clean table
    await sqlite.execute(`CREATE INDEX IF NOT EXISTS idx_thirdtime_session_history_owner ON thirdtime_session_history(owner_token, ended_at DESC)`);
    await sqlite.execute(`CREATE UNIQUE INDEX idx_thirdtime_session_history_session ON thirdtime_session_history(owner_token, started_at)`);
  }

  // 5. Create thirdtime_event_log
  await sqlite.execute(`
    CREATE TABLE IF NOT EXISTS thirdtime_event_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      metadata TEXT,
      passphrase TEXT
    )
  `);

  try {
    await sqlite.execute(`CREATE INDEX IF NOT EXISTS idx_thirdtime_event_log_user ON thirdtime_event_log(user_id, timestamp DESC)`);
  } catch (_) {
    // Index already exists
  }

  try {
    await sqlite.execute(`CREATE INDEX IF NOT EXISTS idx_thirdtime_event_log_group ON thirdtime_event_log(passphrase, timestamp DESC)`);
  } catch (_) {
    // Index already exists
  }

  // 6. Create studiokare_user_preferences
  await sqlite.execute(`
    CREATE TABLE IF NOT EXISTS studiokare_user_preferences (
      user_id TEXT NOT NULL,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, key)
    )
  `);

  // 7. Create thirdtime_group_memberships junction table
  await sqlite.execute(`
    CREATE TABLE IF NOT EXISTS thirdtime_group_memberships (
      user_id TEXT NOT NULL,
      passphrase TEXT NOT NULL,
      joined_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, passphrase)
    )
  `);

  try {
    await sqlite.execute(`CREATE INDEX IF NOT EXISTS idx_group_memberships_passphrase ON thirdtime_group_memberships(passphrase)`);
  } catch (_) {
    // Index already exists
  }

  // Migrate existing passphrase data to junction table
  await sqlite.execute(`
    INSERT OR IGNORE INTO thirdtime_group_memberships (user_id, passphrase)
      SELECT user_id, passphrase FROM thirdtime_timer_states
      WHERE passphrase IS NOT NULL
  `);

  // Default max_groups config
  await sqlite.execute(`
    INSERT OR IGNORE INTO thirdtime_app_config (key, value) VALUES ('max_groups', '3')
  `);

  // 8. Create thirdtime_onboarding
  await sqlite.execute(`
    CREATE TABLE IF NOT EXISTS thirdtime_onboarding (
      identifier TEXT PRIMARY KEY,
      data TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  // Add version column for optimistic concurrency (multi-device sync)
  try {
    await sqlite.execute(`ALTER TABLE thirdtime_timer_states ADD COLUMN version INTEGER NOT NULL DEFAULT 1`);
  } catch (_) {
    // Column already exists
  }

  // Add display_name to event_log so events are self-contained
  try {
    await sqlite.execute(`ALTER TABLE thirdtime_event_log ADD COLUMN display_name TEXT DEFAULT NULL`);
    // Backfill existing events from timer_states (best-effort)
    await sqlite.execute(`
      UPDATE thirdtime_event_log SET display_name = (
        SELECT display_name FROM thirdtime_timer_states
        WHERE thirdtime_timer_states.user_id = thirdtime_event_log.user_id
      )
    `);
  } catch (_) {
    // Column already exists
  }

  // 9. Create thirdtime_insights_cache
  await sqlite.execute(`
    CREATE TABLE IF NOT EXISTS thirdtime_insights_cache (
      cache_key TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      generated_at TEXT NOT NULL
    )
  `);

  // 10. One-time migration: copy data from old tables to new tables, then drop old tables
  try {
    await sqlite.execute("SELECT 1 FROM timer_states LIMIT 1");

    // Old tables exist — migrate data
    await sqlite.execute(`INSERT OR IGNORE INTO thirdtime_timer_states SELECT * FROM timer_states`);
    await sqlite.execute(`INSERT OR IGNORE INTO thirdtime_session_history SELECT * FROM session_history`);

    try {
      await sqlite.execute(`INSERT OR IGNORE INTO thirdtime_app_config SELECT * FROM app_config`);
    } catch (_) {
      // app_config may not have had data
    }

    // Drop old indexes
    try { await sqlite.execute(`DROP INDEX IF EXISTS idx_session_history_owner`); } catch (_) { /* */ }
    try { await sqlite.execute(`DROP INDEX IF EXISTS idx_session_history_session`); } catch (_) { /* */ }

    // Drop old tables
    await sqlite.execute(`DROP TABLE IF EXISTS timer_states`);
    await sqlite.execute(`DROP TABLE IF EXISTS session_history`);
    await sqlite.execute(`DROP TABLE IF EXISTS app_config`);
  } catch (_) {
    // Old timer_states table doesn't exist — already migrated, nothing to do
  }
}
