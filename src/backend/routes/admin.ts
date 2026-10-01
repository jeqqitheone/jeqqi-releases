import { Hono } from "npm:hono";
import { sqlite } from "https://esm.town/v/std/sqlite";
import {
  clearGroupPassphrase,
  deleteEventLog,
  deleteSessionHistory,
  deleteTimerState,
  getAllEventLogs,
  getAllGroups,
  getAllSessionHistory,
  getAllTimerStates,
  getAllUsers,
  mergeSessions,
  mergeUsers,
  stopTimerSession,
} from "../database/admin-queries.ts";
import { getConfig, setConfig } from "../database/config-queries.ts";
import { updateDisplayName } from "../database/queries.ts";

const adminApp = new Hono();

// Compute HMAC-SHA256(key, message) and return hex string
async function computeHmac(key: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Timing-safe comparison of two strings via constant-time byte XOR
async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [bufA, bufB] = [encoder.encode(a), encoder.encode(b)];
  if (bufA.length !== bufB.length) return false;
  let result = 0;
  for (let i = 0; i < bufA.length; i++) {
    result |= bufA[i] ^ bufB[i];
  }
  return result === 0;
}

// Auth middleware — skip /login
adminApp.use("/*", async (c, next) => {
  if (c.req.path.endsWith("/login")) return next();

  const adminPassword = Deno.env.get("ADMIN_PASSWORD");
  if (!adminPassword) {
    return c.json({ error: "Admin not configured" }, 500);
  }

  const auth = c.req.header("Authorization");
  if (!auth?.startsWith("Bearer ")) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const token = auth.slice(7);
  const expectedToken = await computeHmac(adminPassword, "thirdtimer-admin");
  const valid = await timingSafeEqual(token, expectedToken);
  if (!valid) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  return next();
});

// POST /login — validate password, return HMAC token
adminApp.post("/login", async (c) => {
  const { password } = await c.req.json();
  const adminPassword = Deno.env.get("ADMIN_PASSWORD");

  if (!adminPassword) {
    return c.json({ error: "Admin not configured" }, 500);
  }

  const valid = await timingSafeEqual(password ?? "", adminPassword);
  if (!valid) {
    return c.json({ error: "Invalid password" }, 401);
  }

  const token = await computeHmac(adminPassword, "thirdtimer-admin");
  return c.json({ token });
});

// POST /logout — no-op on backend; client clears stored token
adminApp.post("/logout", async (c) => {
  return c.json({ success: true });
});

// GET /sessions — all thirdtime_timer_states
adminApp.get("/sessions", async (c) => {
  const sessions = await getAllTimerStates();
  return c.json({ sessions });
});

// DELETE /sessions/:userId — delete one timer_state
adminApp.delete("/sessions/:userId", async (c) => {
  const userId = c.req.param("userId");
  await deleteTimerState(userId);
  return c.json({ success: true });
});

// PUT /sessions/:userId/display-name — update display name
adminApp.put("/sessions/:userId/display-name", async (c) => {
  const userId = c.req.param("userId");
  const { displayName } = await c.req.json();
  await updateDisplayName(userId, displayName ?? null);
  return c.json({ success: true });
});

// POST /sessions/:userId/stop — reset session to idle
adminApp.post("/sessions/:userId/stop", async (c) => {
  const userId = c.req.param("userId");
  await stopTimerSession(userId);
  return c.json({ success: true });
});

// POST /sessions/merge — merge multiple sessions into one
adminApp.post("/sessions/merge", async (c) => {
  const { winnerId, loserIds } = await c.req.json();
  if (!winnerId || !Array.isArray(loserIds) || loserIds.length === 0) {
    return c.json({ error: "winnerId and non-empty loserIds array required" }, 400);
  }
  if (loserIds.includes(winnerId)) {
    return c.json({ error: "winnerId must not be in loserIds" }, 400);
  }
  const sessions = await getAllTimerStates();
  const sessionIds = new Set(sessions.map((s) => s.userId));
  const allIds = [winnerId, ...loserIds];
  const missing = allIds.filter((id) => !sessionIds.has(id));
  if (missing.length > 0) {
    return c.json({ error: `Session(s) not found: ${missing.join(", ")}` }, 404);
  }
  await mergeSessions(winnerId, loserIds);
  return c.json({ success: true });
});

// GET /groups — distinct passphrases with member counts
adminApp.get("/groups", async (c) => {
  const groups = await getAllGroups();
  return c.json({ groups });
});

// DELETE /groups/:passphrase — set passphrase=NULL for all members
adminApp.delete("/groups/:passphrase", async (c) => {
  const passphrase = c.req.param("passphrase");
  await clearGroupPassphrase(passphrase);
  return c.json({ success: true });
});

// GET /history — recent thirdtime_session_history
adminApp.get("/history", async (c) => {
  const history = await getAllSessionHistory(100);
  return c.json({ history });
});

// DELETE /history/:id — delete one history row
adminApp.delete("/history/:id", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  await deleteSessionHistory(id);
  return c.json({ success: true });
});

// GET /users — all registered users with token counts
adminApp.get("/users", async (c) => {
  const users = await getAllUsers();
  return c.json({ users });
});

// POST /users/merge — merge loser into winner
adminApp.post("/users/merge", async (c) => {
  const { winnerId, loserId } = await c.req.json();
  if (!winnerId || !loserId) {
    return c.json({ error: "winnerId and loserId required" }, 400);
  }
  if (winnerId === loserId) {
    return c.json({ error: "winnerId and loserId must be different" }, 400);
  }
  const users = await getAllUsers();
  const winnerExists = users.some((u) => u.id === winnerId);
  const loserExists = users.some((u) => u.id === loserId);
  if (!winnerExists || !loserExists) {
    return c.json({ error: "One or both user IDs not found" }, 404);
  }
  await mergeUsers(winnerId, loserId);
  return c.json({ success: true });
});

// GET /events — recent event log entries
adminApp.get("/events", async (c) => {
  const events = await getAllEventLogs(200);
  return c.json({ events });
});

// DELETE /events/:id — delete one event log entry
adminApp.delete("/events/:id", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  await deleteEventLog(id);
  return c.json({ success: true });
});

// GET /config — all app config
adminApp.get("/config", async (c) => {
  const config = await getConfig();
  return c.json({ config });
});

// PUT /config — upsert a single config key
adminApp.put("/config", async (c) => {
  const { key, value } = await c.req.json();
  if (!key || value == null) {
    return c.json({ error: "key and value required" }, 400);
  }
  await setConfig(key, String(value));
  return c.json({ success: true });
});

// GET /history-diagnostics — check for duplicate session history rows
adminApp.get("/history-diagnostics", async (c) => {
  const totalResult = await sqlite.execute(
    `SELECT COUNT(*) as total FROM thirdtime_session_history`,
  );
  const totalRows = totalResult.rows[0][0] as number;

  const distinctResult = await sqlite.execute(
    `SELECT COUNT(*) as distinct_count FROM (SELECT DISTINCT owner_token, started_at FROM thirdtime_session_history)`,
  );
  const distinctPairs = distinctResult.rows[0][0] as number;

  const duplicateCount = totalRows - distinctPairs;

  let topDuplicates: Array<{ ownerToken: string; startedAt: string; count: number }> = [];
  if (duplicateCount > 0) {
    const dupResult = await sqlite.execute(
      `SELECT owner_token, started_at, COUNT(*) as cnt
       FROM thirdtime_session_history
       GROUP BY owner_token, started_at
       HAVING cnt > 1
       ORDER BY cnt DESC
       LIMIT 10`,
    );
    const cols = dupResult.columns;
    topDuplicates = dupResult.rows.map((row) => ({
      ownerToken: row[cols.indexOf("owner_token")] as string,
      startedAt: row[cols.indexOf("started_at")] as string,
      count: row[cols.indexOf("cnt")] as number,
    }));
  }

  // Check if the unique index exists
  const indexResult = await sqlite.execute(
    `SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_thirdtime_session_history_session'`,
  );
  const uniqueIndexExists = indexResult.rows.length > 0;

  return c.json({
    totalRows,
    distinctPairs,
    duplicateCount,
    uniqueIndexExists,
    topDuplicates,
  });
});

export default adminApp;
