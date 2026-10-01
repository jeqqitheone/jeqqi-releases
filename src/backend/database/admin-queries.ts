import { sqlite } from "https://esm.town/v/std/sqlite";
import { saveSessionHistory } from "./queries.ts";
import { getUserById } from "./auth-queries.ts";

export async function getAllTimerStates() {
  const result = await sqlite.execute("SELECT * FROM thirdtime_timer_states");
  const cols = result.columns;
  return result.rows.map((row) => {
    const col = (name: string) => row[cols.indexOf(name)];
    return {
      userId: col("user_id") as string,
      mode: col("mode") as string,
      workStartTime: col("work_start_time") as number | null,
      breakStartTime: col("break_start_time") as number | null,
      savedBreakMinutes: col("saved_break_minutes") as number,
      breakFraction: col("break_fraction") as number,
      totalWorkTime: col("total_work_time") as number,
      totalBreakTime: col("total_break_time") as number,
      passphrase: col("passphrase") as string | null,
      displayName: col("display_name") as string | null,
      sessionIntent: col("session_intent") as string | null,
      sessionStartedAt: col("session_started_at") as number | null,
    };
  });
}

export async function deleteTimerState(userId: string): Promise<void> {
  await sqlite.execute({
    sql: "DELETE FROM thirdtime_group_memberships WHERE user_id = ?",
    args: [userId],
  });
  await sqlite.execute({
    sql: "DELETE FROM thirdtime_timer_states WHERE user_id = ?",
    args: [userId],
  });
}

export async function getAllGroups() {
  const result = await sqlite.execute(
    `SELECT m.passphrase, COUNT(*) as member_count,
            GROUP_CONCAT(COALESCE(t.display_name, m.user_id)) as members
     FROM thirdtime_group_memberships m
     LEFT JOIN thirdtime_timer_states t ON m.user_id = t.user_id
     GROUP BY m.passphrase`
  );
  const cols = result.columns;
  return result.rows.map((row) => {
    const col = (name: string) => row[cols.indexOf(name)];
    return {
      passphrase: col("passphrase") as string,
      memberCount: col("member_count") as number,
      members: col("members") as string,
    };
  });
}

export async function clearGroupPassphrase(passphrase: string): Promise<void> {
  await sqlite.execute({
    sql: "DELETE FROM thirdtime_group_memberships WHERE passphrase = ?",
    args: [passphrase],
  });
}

export async function getAllSessionHistory(limit = 100) {
  const result = await sqlite.execute({
    sql: "SELECT * FROM thirdtime_session_history ORDER BY ended_at DESC LIMIT ?",
    args: [limit],
  });
  const cols = result.columns;
  return result.rows.map((row) => {
    const col = (name: string) => row[cols.indexOf(name)];
    return {
      id: col("id") as number,
      ownerToken: col("owner_token") as string,
      intent: col("intent") as string | null,
      workTime: col("work_time") as number,
      breakTime: col("break_time") as number,
      startedAt: col("started_at") as string,
      endedAt: col("ended_at") as string,
      breakFraction: col("break_fraction") as number,
    };
  });
}

export async function deleteSessionHistory(id: number): Promise<void> {
  await sqlite.execute({
    sql: "DELETE FROM thirdtime_session_history WHERE id = ?",
    args: [id],
  });
}

export async function getAllUsers() {
  const result = await sqlite.execute(
    `SELECT u.id, u.email, u.created_at,
            COUNT(ot.owner_token) AS token_count
     FROM studiokare_users u
     LEFT JOIN studiokare_owner_tokens ot ON ot.user_id = u.id
     GROUP BY u.id
     ORDER BY u.created_at DESC`
  );
  const cols = result.columns;
  return result.rows.map((row) => {
    const col = (name: string) => row[cols.indexOf(name)];
    return {
      id: col("id") as string,
      email: col("email") as string,
      createdAt: col("created_at") as string,
      tokenCount: col("token_count") as number,
    };
  });
}

export async function mergeUsers(winnerId: string, loserId: string): Promise<void> {
  // Re-link all loser's owner tokens to winner
  await sqlite.execute({
    sql: "UPDATE studiokare_owner_tokens SET user_id = ? WHERE user_id = ?",
    args: [winnerId, loserId],
  });

  // Re-link loser's login sessions to winner (keeps their browsers logged in)
  await sqlite.execute({
    sql: "UPDATE studiokare_sessions SET user_id = ? WHERE user_id = ?",
    args: [winnerId, loserId],
  });

  // Clean up magic links
  await sqlite.execute({
    sql: "DELETE FROM studiokare_magic_links WHERE user_id = ?",
    args: [loserId],
  });

  // Snapshot loser's in-progress session (if any) before discarding state
  const loserState = await sqlite.execute({
    sql: "SELECT * FROM thirdtime_timer_states WHERE user_id = ?",
    args: [loserId],
  });
  if (loserState.rows.length > 0) {
    const cols = loserState.columns;
    const col = (name: string) => loserState.rows[0][cols.indexOf(name)];
    const sessionStartedAt = col("session_started_at") as number | null;
    if (sessionStartedAt != null) {
      let workTime = (col("total_work_time") as number) || 0;
      let breakTime = (col("total_break_time") as number) || 0;
      const now = Date.now();
      const mode = col("mode") as string;
      if (mode === "working" && col("work_start_time")) {
        workTime += (now - (col("work_start_time") as number)) / 1000 / 60;
      }
      if (mode === "breaking" && col("break_start_time")) {
        breakTime += (now - (col("break_start_time") as number)) / 1000 / 60;
      }
      if (workTime > 0) {
        // Pick one of the loser's tokens (already re-linked to winner by this point)
        const tokenResult = await sqlite.execute({
          sql: "SELECT owner_token FROM studiokare_owner_tokens WHERE user_id = ? LIMIT 1",
          args: [winnerId],
        });
        if (tokenResult.rows.length > 0) {
          const ownerToken = tokenResult.rows[0][0] as string;
          await saveSessionHistory({
            ownerToken,
            intent: col("session_intent") as string | null,
            workTime,
            breakTime,
            startedAt: new Date(sessionStartedAt).toISOString(),
            endedAt: new Date().toISOString(),
            breakFraction: (col("break_fraction") as number) || 0.333,
          });
        }
      }
    }
  }

  // Merge group memberships: transfer loser's groups to winner
  await sqlite.execute({
    sql: `INSERT OR IGNORE INTO thirdtime_group_memberships (user_id, passphrase)
      SELECT ?, passphrase FROM thirdtime_group_memberships WHERE user_id = ?`,
    args: [winnerId, loserId],
  });
  await sqlite.execute({
    sql: "DELETE FROM thirdtime_group_memberships WHERE user_id = ?",
    args: [loserId],
  });

  // Check if winner already has a timer state row
  const winnerState = await sqlite.execute({
    sql: "SELECT user_id FROM thirdtime_timer_states WHERE user_id = ?",
    args: [winnerId],
  });

  if (winnerState.rows.length === 0) {
    // Move loser's timer state to winner
    await sqlite.execute({
      sql: "UPDATE thirdtime_timer_states SET user_id = ? WHERE user_id = ?",
      args: [winnerId, loserId],
    });
  } else {
    // Delete loser's timer state
    await sqlite.execute({
      sql: "DELETE FROM thirdtime_timer_states WHERE user_id = ?",
      args: [loserId],
    });
  }

  // Delete magic links by loser's email (catches login tokens with user_id = NULL)
  const loserUser = await sqlite.execute({
    sql: "SELECT email FROM studiokare_users WHERE id = ?",
    args: [loserId],
  });
  if (loserUser.rows.length > 0) {
    const loserEmail = loserUser.rows[0][0] as string;
    await sqlite.execute({
      sql: "DELETE FROM studiokare_magic_links WHERE email = ?",
      args: [loserEmail],
    });
  }

  // Remove the loser account
  await sqlite.execute({
    sql: "DELETE FROM studiokare_users WHERE id = ?",
    args: [loserId],
  });
}

export async function getAllEventLogs(limit = 100) {
  const result = await sqlite.execute({
    sql: `SELECT e.id, e.user_id, e.event_type, e.timestamp, e.metadata, e.passphrase,
            t.display_name
          FROM thirdtime_event_log e
          LEFT JOIN thirdtime_timer_states t ON e.user_id = t.user_id
          ORDER BY e.timestamp DESC
          LIMIT ?`,
    args: [limit],
  });
  const cols = result.columns;
  return result.rows.map((row) => {
    const col = (name: string) => row[cols.indexOf(name)];
    return {
      id: col("id") as number,
      userId: col("user_id") as string,
      eventType: col("event_type") as string,
      timestamp: col("timestamp") as number,
      metadata: col("metadata") as string | null,
      passphrase: col("passphrase") as string | null,
      displayName: col("display_name") as string | null,
    };
  });
}

export async function deleteEventLog(id: number): Promise<void> {
  await sqlite.execute({
    sql: "DELETE FROM thirdtime_event_log WHERE id = ?",
    args: [id],
  });
}

export async function stopTimerSession(userId: string): Promise<void> {
  await sqlite.execute({
    sql: `UPDATE thirdtime_timer_states SET
      mode = 'idle',
      work_start_time = NULL,
      break_start_time = NULL,
      saved_break_minutes = 0,
      total_work_time = 0,
      total_break_time = 0,
      session_intent = NULL,
      session_started_at = NULL
    WHERE user_id = ?`,
    args: [userId],
  });
}

export async function mergeSessions(winnerId: string, loserIds: string[]): Promise<void> {
  for (const loserId of loserIds) {
    const winnerUser = await getUserById(winnerId);
    const loserUser = await getUserById(loserId);

    if (winnerUser && loserUser) {
      // Both are authenticated users — full merge
      await mergeUsers(winnerId, loserId);
    } else {
      // At least one is anonymous — handle timer state only
      const loserState = await sqlite.execute({
        sql: "SELECT * FROM thirdtime_timer_states WHERE user_id = ?",
        args: [loserId],
      });

      if (loserState.rows.length > 0) {
        const cols = loserState.columns;
        const col = (name: string) => loserState.rows[0][cols.indexOf(name)];
        const sessionStartedAt = col("session_started_at") as number | null;

        // Snapshot loser's in-progress session to history (best effort)
        if (sessionStartedAt != null) {
          let workTime = (col("total_work_time") as number) || 0;
          let breakTime = (col("total_break_time") as number) || 0;
          const now = Date.now();
          const mode = col("mode") as string;
          if (mode === "working" && col("work_start_time")) {
            workTime += (now - (col("work_start_time") as number)) / 1000 / 60;
          }
          if (mode === "breaking" && col("break_start_time")) {
            breakTime += (now - (col("break_start_time") as number)) / 1000 / 60;
          }
          if (workTime > 0) {
            const tokenResult = await sqlite.execute({
              sql: "SELECT owner_token FROM studiokare_owner_tokens WHERE user_id = ? LIMIT 1",
              args: [winnerId],
            });
            if (tokenResult.rows.length > 0) {
              const ownerToken = tokenResult.rows[0][0] as string;
              await saveSessionHistory({
                ownerToken,
                intent: col("session_intent") as string | null,
                workTime,
                breakTime,
                startedAt: new Date(sessionStartedAt).toISOString(),
                endedAt: new Date().toISOString(),
                breakFraction: (col("break_fraction") as number) || 0.333,
              });
            }
          }
        }

        // Merge group memberships
        await sqlite.execute({
          sql: `INSERT OR IGNORE INTO thirdtime_group_memberships (user_id, passphrase)
            SELECT ?, passphrase FROM thirdtime_group_memberships WHERE user_id = ?`,
          args: [winnerId, loserId],
        });
        await sqlite.execute({
          sql: "DELETE FROM thirdtime_group_memberships WHERE user_id = ?",
          args: [loserId],
        });

        // Move or delete loser's timer state
        const winnerState = await sqlite.execute({
          sql: "SELECT user_id FROM thirdtime_timer_states WHERE user_id = ?",
          args: [winnerId],
        });

        if (winnerState.rows.length === 0) {
          await sqlite.execute({
            sql: "UPDATE thirdtime_timer_states SET user_id = ? WHERE user_id = ?",
            args: [winnerId, loserId],
          });
        } else {
          await sqlite.execute({
            sql: "DELETE FROM thirdtime_timer_states WHERE user_id = ?",
            args: [loserId],
          });
        }
      }
    }
  }
}
