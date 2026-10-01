import { sqlite } from "https://esm.town/v/std/sqlite";
import type { GlobalAggregate, GroupMemberState, IntentEvent, SessionRecord, TimerEvent, TimerEventLog, TimerState, VersionedTimerState } from "../../shared/types.ts";

export type SaveStateResult =
  | { conflict: false; version: number }
  | { conflict: true; currentState: VersionedTimerState };

const ADJECTIVES = [
  "bold", "calm", "cool", "eager", "fair", "fond", "glad", "keen",
  "kind", "mild", "neat", "safe", "warm", "wise", "able", "brave",
  "busy", "cozy", "deft", "fast", "firm", "free", "good", "happy",
];
const NOUNS = [
  "kare", "curie", "darwin", "euler", "fermi", "gauss", "hopper",
  "knuth", "lamar", "morse", "nobel", "planck", "turing", "yonath",
  "agnesi", "bohr", "dirac", "faraday", "hertz", "kepler", "lovelace",
  "mendel", "noether", "pascal",
];

function generatePseudonym(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = ((hash << 5) - hash + userId.charCodeAt(i)) | 0;
  }
  const h = Math.abs(hash);
  return `${ADJECTIVES[h % ADJECTIVES.length]}-${NOUNS[(h >>> 8) % NOUNS.length]}`;
}

export async function getState(userId: string): Promise<VersionedTimerState | null> {
  const result = await sqlite.execute({
    sql: "SELECT * FROM thirdtime_timer_states WHERE user_id = ?",
    args: [userId],
  });

  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  const cols = result.columns;
  const col = (name: string) => row[cols.indexOf(name)];

  return {
    mode: col("mode") as TimerState["mode"],
    workStartTime: col("work_start_time") as number | null,
    breakStartTime: col("break_start_time") as number | null,
    savedBreakMinutes: col("saved_break_minutes") as number,
    breakFraction: col("break_fraction") as number,
    totalWorkTime: col("total_work_time") as number,
    totalBreakTime: col("total_break_time") as number,
    sessionStartedAt: col("session_started_at") as number | null,
    displayName: col("display_name") as string | null,
    sessionIntent: col("session_intent") as string | null,
    version: (col("version") as number) ?? 1,
  };
}

export async function updateDisplayName(userId: string, displayName: string | null): Promise<void> {
  await sqlite.execute({
    sql: `UPDATE thirdtime_timer_states SET display_name = ? WHERE user_id = ?`,
    args: [displayName, userId],
  });
}

export async function saveState(
  userId: string,
  state: TimerState,
  sessionIntent: string | null = null,
  options?: { expectedVersion?: number; forceVersion?: boolean },
): Promise<SaveStateResult> {
  if (options?.expectedVersion != null && !options.forceVersion) {
    // Optimistic concurrency: only update if version matches
    const result = await sqlite.execute({
      sql: `UPDATE thirdtime_timer_states
        SET mode = ?, work_start_time = ?, break_start_time = ?, saved_break_minutes = ?,
            break_fraction = ?, total_work_time = ?, total_break_time = ?,
            session_intent = ?, session_started_at = ?,
            version = version + 1
        WHERE user_id = ? AND version = ?`,
      args: [
        state.mode,
        state.workStartTime,
        state.breakStartTime,
        state.savedBreakMinutes,
        state.breakFraction,
        state.totalWorkTime,
        state.totalBreakTime,
        sessionIntent,
        state.sessionStartedAt,
        userId,
        options.expectedVersion,
      ],
    });

    if (result.rowsAffected === 0) {
      // Version mismatch — return current state for conflict resolution
      const currentState = await getState(userId);
      if (currentState) {
        return { conflict: true, currentState };
      }
      // Row doesn't exist at all — fall through to insert
    } else {
      return { conflict: false, version: options.expectedVersion + 1 };
    }
  }

  // INSERT ... ON CONFLICT: preserves display_name on update, sets NULL on first insert
  await sqlite.execute({
    sql: `INSERT INTO thirdtime_timer_states
      (user_id, mode, work_start_time, break_start_time, saved_break_minutes, break_fraction, total_work_time, total_break_time, passphrase, display_name, session_intent, session_started_at, version)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, 1)
      ON CONFLICT(user_id) DO UPDATE SET
        mode = excluded.mode,
        work_start_time = excluded.work_start_time,
        break_start_time = excluded.break_start_time,
        saved_break_minutes = excluded.saved_break_minutes,
        break_fraction = excluded.break_fraction,
        total_work_time = excluded.total_work_time,
        total_break_time = excluded.total_break_time,
        session_intent = excluded.session_intent,
        session_started_at = excluded.session_started_at,
        version = thirdtime_timer_states.version + 1`,
    args: [
      userId,
      state.mode,
      state.workStartTime,
      state.breakStartTime,
      state.savedBreakMinutes,
      state.breakFraction,
      state.totalWorkTime,
      state.totalBreakTime,
      sessionIntent,
      state.sessionStartedAt,
    ],
  });

  // Read back the version
  const updated = await getState(userId);
  return { conflict: false, version: updated?.version ?? 1 };
}

export async function deleteUserData(ownerTokens: string[], userId: string, preferenceUserId?: string): Promise<void> {
  if (ownerTokens.length > 0) {
    const placeholders = ownerTokens.map(() => "?").join(", ");
    await sqlite.execute({
      sql: `DELETE FROM thirdtime_session_history WHERE owner_token IN (${placeholders})`,
      args: ownerTokens,
    });
  }
  await sqlite.execute({ sql: "DELETE FROM thirdtime_event_log WHERE user_id = ?", args: [userId] });
  await sqlite.execute({ sql: "DELETE FROM thirdtime_group_memberships WHERE user_id = ?", args: [userId] });
  await sqlite.execute({ sql: "DELETE FROM thirdtime_timer_states WHERE user_id = ?", args: [userId] });
  if (preferenceUserId) {
    await sqlite.execute({ sql: "DELETE FROM thirdtime_insights_cache WHERE cache_key = ?", args: [preferenceUserId] });
  }
}

export async function addGroupMembership(userId: string, passphrase: string): Promise<void> {
  await sqlite.execute({
    sql: `INSERT OR IGNORE INTO thirdtime_group_memberships (user_id, passphrase) VALUES (?, ?)`,
    args: [userId, passphrase],
  });
}

export async function removeGroupMembership(userId: string, passphrase: string): Promise<void> {
  await sqlite.execute({
    sql: `DELETE FROM thirdtime_group_memberships WHERE user_id = ? AND passphrase = ?`,
    args: [userId, passphrase],
  });
}

export async function getUserGroupMemberships(userId: string): Promise<string[]> {
  const result = await sqlite.execute({
    sql: `SELECT passphrase FROM thirdtime_group_memberships WHERE user_id = ?`,
    args: [userId],
  });
  return result.rows.map((row) => row[0] as string);
}

export async function getGroupMemberCount(passphrase: string): Promise<number> {
  const result = await sqlite.execute({
    sql: `SELECT COUNT(*) as count FROM thirdtime_group_memberships WHERE passphrase = ?`,
    args: [passphrase],
  });
  return result.rows[0][0] as number;
}

export async function getGroupStates(passphrase: string, excludeUserId: string): Promise<GroupMemberState[]> {
  const result = await sqlite.execute({
    sql: `SELECT t.user_id, t.mode, t.work_start_time, t.break_start_time,
           t.display_name, t.session_intent, t.break_fraction
    FROM thirdtime_timer_states t
    JOIN thirdtime_group_memberships m ON t.user_id = m.user_id
    WHERE m.passphrase = ? AND t.user_id != ?`,
    args: [passphrase, excludeUserId],
  });

  const cols = result.columns;
  return result.rows.map((row) => {
    const col = (name: string) => row[cols.indexOf(name)];
    const displayName = col("display_name") as string | null;
    return {
      mode: col("mode") as GroupMemberState["mode"],
      workStartTime: col("work_start_time") as number | null,
      breakStartTime: col("break_start_time") as number | null,
      displayName: displayName || generatePseudonym(col("user_id") as string),
      sessionIntent: col("session_intent") as string | null,
      breakFraction: (col("break_fraction") as number) ?? 0.333,
    };
  });
}

export async function getActiveTimerCount(): Promise<number> {
  const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const result = await sqlite.execute({
    sql: "SELECT COUNT(*) as count FROM thirdtime_timer_states WHERE work_start_time IS NOT NULL AND work_start_time > ?",
    args: [oneDayAgo],
  });
  return result.rows[0][0] as number;
}

export async function saveSessionHistory(record: {
  ownerToken: string;
  intent: string | null;
  workTime: number;
  breakTime: number;
  startedAt: string;
  endedAt: string;
  breakFraction: number;
}): Promise<void> {
  await sqlite.execute({
    sql: `INSERT INTO thirdtime_session_history (owner_token, intent, work_time, break_time, started_at, ended_at, break_fraction)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(owner_token, started_at) DO UPDATE SET
        intent = COALESCE(excluded.intent, thirdtime_session_history.intent),
        work_time = excluded.work_time,
        break_time = excluded.break_time,
        ended_at = excluded.ended_at,
        break_fraction = excluded.break_fraction`,
    args: [
      record.ownerToken,
      record.intent,
      record.workTime,
      record.breakTime,
      record.startedAt,
      record.endedAt,
      record.breakFraction,
    ],
  });
}

export async function getDistinctIntents(ownerTokens: string[]): Promise<string[]> {
  if (ownerTokens.length === 0) return [];
  const placeholders = ownerTokens.map(() => "?").join(", ");
  const result = await sqlite.execute({
    sql: `SELECT intent FROM thirdtime_session_history WHERE owner_token IN (${placeholders}) AND intent IS NOT NULL AND intent != '' GROUP BY intent ORDER BY MAX(ended_at) DESC`,
    args: ownerTokens,
  });
  return result.rows.map((row) => row[0] as string);
}

export async function getHistoryByIntent(ownerTokens: string[]): Promise<Array<{
  intent: string;
  sessionCount: number;
  totalWorkTime: number;
  avgSessionLength: number;
  daysWorked: number;
  lastWorked: string;
}>> {
  if (ownerTokens.length === 0) return [];
  const placeholders = ownerTokens.map(() => "?").join(", ");
  const result = await sqlite.execute({
    sql: `SELECT
      COALESCE(intent, '(no intent)') as intent,
      COUNT(*) as session_count,
      SUM(work_time) as total_work_time,
      AVG(work_time) as avg_session_length,
      COUNT(DISTINCT DATE(ended_at)) as days_worked,
      MAX(ended_at) as last_worked
    FROM thirdtime_session_history
    WHERE owner_token IN (${placeholders})
    GROUP BY COALESCE(intent, '(no intent)')
    ORDER BY MAX(ended_at) DESC`,
    args: ownerTokens,
  });

  const cols = result.columns;
  return result.rows.map((row) => {
    const col = (name: string) => row[cols.indexOf(name)];
    return {
      intent: col("intent") as string,
      sessionCount: col("session_count") as number,
      totalWorkTime: col("total_work_time") as number,
      avgSessionLength: col("avg_session_length") as number,
      daysWorked: col("days_worked") as number,
      lastWorked: col("last_worked") as string,
    };
  });
}

export async function getHistorySummary(ownerTokens: string[], period: "daily" | "weekly"): Promise<Array<{
  period: string;
  totalWorkTime: number;
  totalBreakTime: number;
  sessionCount: number;
}>> {
  if (ownerTokens.length === 0) return [];
  const placeholders = ownerTokens.map(() => "?").join(", ");
  const groupExpr = period === "daily"
    ? "DATE(ended_at)"
    : "strftime('%Y-W%W', ended_at)";

  const result = await sqlite.execute({
    sql: `SELECT
      ${groupExpr} as period,
      SUM(work_time) as total_work_time,
      SUM(break_time) as total_break_time,
      COUNT(*) as session_count
    FROM thirdtime_session_history
    WHERE owner_token IN (${placeholders})
    GROUP BY ${groupExpr}
    ORDER BY period DESC
    LIMIT 30`,
    args: ownerTokens,
  });

  const cols = result.columns;
  return result.rows.map((row) => {
    const col = (name: string) => row[cols.indexOf(name)];
    return {
      period: col("period") as string,
      totalWorkTime: col("total_work_time") as number,
      totalBreakTime: col("total_break_time") as number,
      sessionCount: col("session_count") as number,
    };
  });
}

export async function getSessionTimeline(ownerTokens: string[], limit = 20, cursor?: string): Promise<{ sessions: SessionRecord[]; nextCursor: string | null }> {
  if (ownerTokens.length === 0) return { sessions: [], nextCursor: null };
  const placeholders = ownerTokens.map(() => "?").join(", ");
  const args: (string | number)[] = [...ownerTokens];
  let cursorClause = "";
  if (cursor) {
    cursorClause = "AND started_at < ?";
    args.push(cursor);
  }
  args.push(limit + 1);

  const result = await sqlite.execute({
    sql: `SELECT id, intent, work_time, break_time, started_at, ended_at, break_fraction
      FROM thirdtime_session_history
      WHERE owner_token IN (${placeholders}) ${cursorClause}
      ORDER BY started_at DESC
      LIMIT ?`,
    args,
  });

  const cols = result.columns;
  const rows = result.rows.map((row) => {
    const col = (name: string) => row[cols.indexOf(name)];
    return {
      id: col("id") as number,
      intent: col("intent") as string | null,
      workTime: col("work_time") as number,
      breakTime: col("break_time") as number,
      startedAt: col("started_at") as string,
      endedAt: col("ended_at") as string,
      breakFraction: col("break_fraction") as number,
    };
  });

  if (rows.length > limit) {
    const last = rows.pop()!;
    return { sessions: rows, nextCursor: last.startedAt };
  }
  return { sessions: rows, nextCursor: null };
}

export async function getGlobalAggregate(ownerTokens: string[]): Promise<GlobalAggregate> {
  if (ownerTokens.length === 0) {
    return { totalSessions: 0, totalWorkTime: 0, totalBreakTime: 0, avgSessionLength: 0, distinctIntents: 0, firstSessionDate: null };
  }
  const placeholders = ownerTokens.map(() => "?").join(", ");
  const result = await sqlite.execute({
    sql: `SELECT
      COUNT(*) as total_sessions,
      COALESCE(SUM(work_time), 0) as total_work_time,
      COALESCE(SUM(break_time), 0) as total_break_time,
      COALESCE(AVG(work_time), 0) as avg_session_length,
      COUNT(DISTINCT CASE WHEN intent IS NOT NULL AND intent != '' THEN intent END) as distinct_intents,
      MIN(started_at) as first_session_date
    FROM thirdtime_session_history
    WHERE owner_token IN (${placeholders})`,
    args: ownerTokens,
  });

  const cols = result.columns;
  const row = result.rows[0];
  const col = (name: string) => row[cols.indexOf(name)];
  return {
    totalSessions: col("total_sessions") as number,
    totalWorkTime: col("total_work_time") as number,
    totalBreakTime: col("total_break_time") as number,
    avgSessionLength: col("avg_session_length") as number,
    distinctIntents: col("distinct_intents") as number,
    firstSessionDate: col("first_session_date") as string | null,
  };
}

export async function saveEvents(userId: string, events: TimerEvent[], passphrase: string | null, displayName: string | null = null): Promise<void> {
  for (const event of events) {
    await sqlite.execute({
      sql: `INSERT INTO thirdtime_event_log (user_id, event_type, timestamp, metadata, passphrase, display_name) VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        userId,
        event.eventType,
        event.timestamp,
        event.metadata ? JSON.stringify(event.metadata) : null,
        passphrase,
        displayName,
      ],
    });
  }
}

export async function getUserEvents(userId: string, limit = 20): Promise<TimerEventLog[]> {
  const result = await sqlite.execute({
    sql: `SELECT id, user_id, event_type, timestamp, metadata, display_name
          FROM thirdtime_event_log
          WHERE user_id = ?
          ORDER BY timestamp DESC
          LIMIT ?`,
    args: [userId, limit],
  });

  const cols = result.columns;
  return result.rows.map((row) => {
    const col = (name: string) => row[cols.indexOf(name)];
    const displayName = col("display_name") as string | null;
    const metadataStr = col("metadata") as string | null;
    return {
      id: col("id") as number,
      userId: col("user_id") as string,
      eventType: col("event_type") as TimerEventLog["eventType"],
      timestamp: col("timestamp") as number,
      metadata: metadataStr ? JSON.parse(metadataStr) : undefined,
      displayName: displayName || generatePseudonym(col("user_id") as string),
    };
  });
}

export async function getGroupEvents(passphrase: string, limit = 20): Promise<TimerEventLog[]> {
  const result = await sqlite.execute({
    sql: `SELECT DISTINCT e.id, e.user_id, e.event_type, e.timestamp, e.metadata,
            COALESCE(t.display_name, e.display_name) as display_name
          FROM thirdtime_event_log e
          JOIN thirdtime_group_memberships m ON e.user_id = m.user_id
          LEFT JOIN thirdtime_timer_states t ON e.user_id = t.user_id
          WHERE m.passphrase = ?
          ORDER BY e.timestamp DESC
          LIMIT ?`,
    args: [passphrase, limit],
  });

  const cols = result.columns;
  return result.rows.map((row) => {
    const col = (name: string) => row[cols.indexOf(name)];
    const displayName = col("display_name") as string | null;
    const metadataStr = col("metadata") as string | null;
    return {
      id: col("id") as number,
      userId: col("user_id") as string,
      eventType: col("event_type") as TimerEventLog["eventType"],
      timestamp: col("timestamp") as number,
      metadata: metadataStr ? JSON.parse(metadataStr) : undefined,
      displayName: displayName || generatePseudonym(col("user_id") as string),
    };
  });
}

export async function mergeIntents(ownerTokens: string[], sourceIntents: string[], targetIntent: string): Promise<number> {
  if (ownerTokens.length === 0 || sourceIntents.length === 0) return 0;

  const tokenPlaceholders = ownerTokens.map(() => "?").join(", ");
  const intentPlaceholders = sourceIntents.map(() => "?").join(", ");

  // Update session history
  const historyResult = await sqlite.execute({
    sql: `UPDATE thirdtime_session_history SET intent = ? WHERE owner_token IN (${tokenPlaceholders}) AND intent IN (${intentPlaceholders})`,
    args: [targetIntent, ...ownerTokens, ...sourceIntents],
  });

  // Update active timer states — user_id matches owner_token directly
  const stateResult = await sqlite.execute({
    sql: `UPDATE thirdtime_timer_states SET session_intent = ? WHERE session_intent IN (${intentPlaceholders}) AND user_id IN (${tokenPlaceholders})`,
    args: [targetIntent, ...sourceIntents, ...ownerTokens],
  });

  return (historyResult.rowsAffected ?? 0) + (stateResult.rowsAffected ?? 0);
}

export async function saveInsightsCache(cacheKey: string, data: string): Promise<void> {
  await sqlite.execute({
    sql: `INSERT INTO thirdtime_insights_cache (cache_key, data, generated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(cache_key) DO UPDATE SET data = excluded.data, generated_at = excluded.generated_at`,
    args: [cacheKey, data, new Date().toISOString()],
  });
}

export async function getInsightsCache(cacheKey: string): Promise<{ data: string; generatedAt: string } | null> {
  const result = await sqlite.execute({
    sql: `SELECT data, generated_at FROM thirdtime_insights_cache WHERE cache_key = ?`,
    args: [cacheKey],
  });
  if (result.rows.length === 0) return null;
  return {
    data: result.rows[0][0] as string,
    generatedAt: result.rows[0][1] as string,
  };
}

export async function getStreakForIntent(ownerTokens: string[], intent: string): Promise<number> {
  if (ownerTokens.length === 0 || !intent) return 0;
  const placeholders = ownerTokens.map(() => "?").join(", ");
  const result = await sqlite.execute({
    sql: `SELECT DISTINCT DATE(started_at) as d
      FROM thirdtime_session_history
      WHERE owner_token IN (${placeholders}) AND intent = ?
      ORDER BY d DESC`,
    args: [...ownerTokens, intent],
  });

  if (result.rows.length === 0) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let streak = 0;
  for (const row of result.rows) {
    const dateStr = row[0] as string;
    const expected = new Date(today);
    expected.setDate(expected.getDate() - streak);
    const expectedStr = expected.toISOString().slice(0, 10);
    if (dateStr === expectedStr) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

export async function getIntentByTimeOfDay(ownerTokens: string[], hour: number): Promise<string | null> {
  if (ownerTokens.length === 0) return null;
  const placeholders = ownerTokens.map(() => "?").join(", ");
  const lowHour = (hour - 1 + 24) % 24;
  const highHour = (hour + 1) % 24;

  // Handle wrap-around (e.g. hour=0 → 23..1)
  const hourCondition = lowHour < highHour
    ? `CAST(strftime('%H', started_at) AS INTEGER) BETWEEN ? AND ?`
    : `(CAST(strftime('%H', started_at) AS INTEGER) >= ? OR CAST(strftime('%H', started_at) AS INTEGER) <= ?)`;

  const result = await sqlite.execute({
    sql: `SELECT intent, COUNT(*) as cnt
      FROM thirdtime_session_history
      WHERE owner_token IN (${placeholders}) AND intent IS NOT NULL AND intent != ''
        AND ${hourCondition}
      GROUP BY intent
      ORDER BY cnt DESC
      LIMIT 1`,
    args: [...ownerTokens, lowHour, highHour],
  });

  if (result.rows.length === 0) return null;
  return result.rows[0][0] as string;
}

export async function getAvgWorkTimeForIntent(ownerTokens: string[], intent: string): Promise<number | null> {
  if (ownerTokens.length === 0 || !intent) return null;
  const placeholders = ownerTokens.map(() => "?").join(", ");
  const result = await sqlite.execute({
    sql: `SELECT AVG(work_time) as avg_wt
      FROM thirdtime_session_history
      WHERE owner_token IN (${placeholders}) AND intent = ?`,
    args: [...ownerTokens, intent],
  });

  if (result.rows.length === 0 || result.rows[0][0] == null) return null;
  return result.rows[0][0] as number;
}

export async function getIntentEvents(userId: string): Promise<IntentEvent[]> {
  const result = await sqlite.execute({
    sql: `SELECT event_type, timestamp, metadata FROM thirdtime_event_log
          WHERE user_id = ? AND event_type IN ('intent_set', 'intent_cleared')
          ORDER BY timestamp DESC`,
    args: [userId],
  });

  const cols = result.columns;
  return result.rows.map((row) => {
    const col = (name: string) => row[cols.indexOf(name)];
    const metadataStr = col("metadata") as string | null;
    const metadata = metadataStr ? JSON.parse(metadataStr) : {};
    return {
      eventType: col("event_type") as IntentEvent["eventType"],
      timestamp: col("timestamp") as number,
      intent: (metadata.intent as string) ?? null,
    };
  });
}
