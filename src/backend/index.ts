import { readFile, serveFile } from "https://esm.town/v/std/utils@85-main/index.ts";
import { Hono } from "npm:hono";
import favicon from "../frontend/favicon.http.tsx";
import type { TimerEvent, TimerState } from "../shared/types.ts";
import { runMigrations } from "./database/migrations.ts";
import { runAuthMigrations } from "./database/auth-migrations.ts";
import { addGroupMembership, deleteUserData, getActiveTimerCount, getAvgWorkTimeForIntent, getDistinctIntents, getGlobalAggregate, getGroupEvents, getGroupStates, getHistoryByIntent, getHistorySummary, getInsightsCache, getIntentByTimeOfDay, getIntentEvents, getStreakForIntent, getUserGroupMemberships, getSessionTimeline, getState, getUserEvents, mergeIntents, removeGroupMembership, saveEvents, saveInsightsCache, saveSessionHistory, saveState, updateDisplayName } from "./database/queries.ts";
import { getOwnerTokensForUser } from "./database/auth-queries.ts";
import { getConfig } from "./database/config-queries.ts";
import { deleteUserPreferences, getUserPreferences, setUserPreferences } from "./database/preferences-queries.ts";
import { getOnboarding, saveOnboarding, mergeOnboarding } from "./database/onboarding-queries.ts";
import { generateInsights } from "./insights.ts";
import adminApp from "./routes/admin.ts";
import authApp from "./routes/auth.ts";
import { authMiddleware } from "./auth/middleware.ts";

await runMigrations();
await runAuthMigrations();

const app = new Hono();

// Unwrap Hono errors to see original error details
app.onError((err, _c) => {
  throw err;
});

// Auth middleware — sets c.get("user") for all routes (null if anonymous)
app.use("*", authMiddleware);

// Auth routes
app.route("/auth", authApp);

// API endpoints for per-user state persistence
app.get("/api/state/:userId", async (c) => {
  try {
    const userId = c.req.param('userId');
    if (!userId) {
      return c.json({ error: "User ID required" }, 400);
    }

    const state = await getState(userId);
    return c.json(state || null);
  } catch (error) {
    // If no state exists yet, return null
    return c.json(null);
  }
});

app.post("/api/state/:userId", async (c) => {
  try {
    const userId = c.req.param('userId');
    if (!userId) {
      return c.json({ error: "User ID required" }, 400);
    }

    const body = await c.req.json();
    const state: TimerState = body.state ?? body;
    const sessionIntent: string | null = body.sessionIntent ?? null;
    const ownerToken: string | null = body.ownerToken ?? null;
    await saveState(userId, state, sessionIntent);

    // Upsert session history if there's an active session
    // Include in-progress work/break segment so closing mid-block doesn't lose time
    if (ownerToken && state.sessionStartedAt != null) {
      let workTime = state.totalWorkTime;
      let breakTime = state.totalBreakTime;
      const now = Date.now();
      if (state.mode === "working" && state.workStartTime) {
        workTime += (now - state.workStartTime) / 1000 / 60;
      }
      if (state.mode === "breaking" && state.breakStartTime) {
        breakTime += (now - state.breakStartTime) / 1000 / 60;
      }
      if (workTime > 0) {
        await saveSessionHistory({
          ownerToken,
          intent: sessionIntent,
          workTime,
          breakTime,
          startedAt: new Date(state.sessionStartedAt).toISOString(),
          endedAt: new Date().toISOString(),
          breakFraction: state.breakFraction,
        });
      }
    }

    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: "Failed to save state" }, 500);
  }
});

// Authenticated-user state routes (keyed by auth account ID, not device user_id)
app.get("/api/me/state", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  try {
    const state = await getState(user.id);
    return c.json(state || null);
  } catch {
    return c.json(null);
  }
});

app.post("/api/me/state", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  try {
    const body = await c.req.json();
    const state: TimerState = body.state ?? body;
    const sessionIntent: string | null = body.sessionIntent ?? null;
    const ownerToken: string | null = body.ownerToken ?? null;
    const expectedVersion: number | undefined = body.expectedVersion;
    const forceVersion: boolean = body.forceVersion === true;

    const result = await saveState(user.id, state, sessionIntent, {
      expectedVersion,
      forceVersion,
    });

    if (result.conflict) {
      return c.json({ conflict: true, currentState: result.currentState }, 409);
    }

    if (ownerToken && state.sessionStartedAt != null) {
      let workTime = state.totalWorkTime;
      let breakTime = state.totalBreakTime;
      const now = Date.now();
      if (state.mode === "working" && state.workStartTime) {
        workTime += (now - state.workStartTime) / 1000 / 60;
      }
      if (state.mode === "breaking" && state.breakStartTime) {
        breakTime += (now - state.breakStartTime) / 1000 / 60;
      }
      if (workTime > 0) {
        await saveSessionHistory({
          ownerToken,
          intent: sessionIntent,
          workTime,
          breakTime,
          startedAt: new Date(state.sessionStartedAt).toISOString(),
          endedAt: new Date().toISOString(),
          breakFraction: state.breakFraction,
        });
      }
    }

    return c.json({ success: true, version: result.version });
  } catch {
    return c.json({ error: "Failed to save state" }, 500);
  }
});

// Dedicated display_name endpoints
app.post("/api/display-name", async (c) => {
  const body = await c.req.json();
  const userId: string | undefined = body.userId;
  if (!userId) return c.json({ error: "userId required" }, 400);
  const displayName: string | null = body.displayName ?? null;
  await updateDisplayName(userId, displayName);
  return c.json({ success: true });
});

app.post("/api/me/display-name", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const body = await c.req.json();
  const displayName: string | null = body.displayName ?? null;
  await updateDisplayName(user.id, displayName);
  return c.json({ success: true });
});

// Dedicated event persistence endpoints (decoupled from state saves)
app.post("/api/events", async (c) => {
  const body = await c.req.json();
  const userId: string | undefined = body.userId;
  if (!userId) return c.json({ error: "userId required" }, 400);
  const events: TimerEvent[] = body.events ?? [];
  const passphrase: string | null = body.passphrase ?? null;
  const displayName: string | null = body.displayName ?? null;
  if (events.length > 0) {
    await saveEvents(userId, events, passphrase, displayName);
  }
  return c.json({ success: true });
});

app.post("/api/me/events", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const body = await c.req.json();
  const events: TimerEvent[] = body.events ?? [];
  const passphrase: string | null = body.passphrase ?? null;
  const displayName: string | null = body.displayName ?? null;
  if (events.length > 0) {
    await saveEvents(user.id, events, passphrase, displayName);
  }
  return c.json({ success: true });
});

app.get("/api/state/:userId/events", async (c) => {
  try {
    const userId = c.req.param("userId");
    if (!userId) return c.json({ error: "User ID required" }, 400);
    const events = await getUserEvents(userId);
    return c.json({ events });
  } catch {
    return c.json({ events: [] });
  }
});

app.get("/api/me/events", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  try {
    const events = await getUserEvents(user.id);
    return c.json({ events });
  } catch {
    return c.json({ events: [] });
  }
});

// Intent events for timeline (authenticated)
app.get("/api/me/intent-events", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  try {
    const events = await getIntentEvents(user.id);
    return c.json({ events });
  } catch {
    return c.json({ events: [] });
  }
});

// Intent events for timeline (anonymous)
app.get("/api/state/:userId/intent-events", async (c) => {
  try {
    const userId = c.req.param("userId");
    if (!userId) return c.json({ error: "User ID required" }, 400);
    const events = await getIntentEvents(userId);
    return c.json({ events });
  } catch {
    return c.json({ events: [] });
  }
});

app.get("/api/group/:passphrase", async (c) => {
  const passphrase = c.req.param("passphrase");
  const excludeUserId = c.req.query("excludeUserId") ?? "";
  const [members, recentEvents] = await Promise.all([
    getGroupStates(passphrase, excludeUserId),
    getGroupEvents(passphrase),
  ]);
  return c.json({ members, recentEvents });
});

// Group join/leave endpoints (anonymous)
app.post("/api/groups/:passphrase/join", async (c) => {
  const passphrase = c.req.param("passphrase");
  const body = await c.req.json();
  const userId: string | undefined = body.userId;
  if (!userId) return c.json({ error: "userId required" }, 400);
  const config = await getConfig();
  const maxGroups = parseInt(config.max_groups ?? "3", 10);
  const currentGroups = await getUserGroupMemberships(userId);
  if (currentGroups.length >= maxGroups) {
    return c.json({ error: "Maximum group limit reached" }, 400);
  }
  await addGroupMembership(userId, passphrase);
  return c.json({ success: true });
});

app.post("/api/groups/:passphrase/leave", async (c) => {
  const passphrase = c.req.param("passphrase");
  const body = await c.req.json();
  const userId: string | undefined = body.userId;
  if (!userId) return c.json({ error: "userId required" }, 400);
  await removeGroupMembership(userId, passphrase);
  return c.json({ success: true });
});

// Group join/leave endpoints (authenticated)
app.post("/api/me/groups/:passphrase/join", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const passphrase = c.req.param("passphrase");
  const config = await getConfig();
  const maxGroups = parseInt(config.max_groups ?? "3", 10);
  const currentGroups = await getUserGroupMemberships(user.id);
  if (currentGroups.length >= maxGroups) {
    return c.json({ error: "Maximum group limit reached" }, 400);
  }
  await addGroupMembership(user.id, passphrase);
  return c.json({ success: true });
});

app.post("/api/me/groups/:passphrase/leave", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const passphrase = c.req.param("passphrase");
  await removeGroupMembership(user.id, passphrase);
  return c.json({ success: true });
});

app.get("/api/me/groups", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const groups = await getUserGroupMemberships(user.id);
  return c.json({ groups });
});

app.get("/api/active-count", async (c) => {
  const count = await getActiveTimerCount();
  return c.json({ count });
});

app.get("/api/nudges", async (c) => {
  const ownerTokens = await resolveOwnerTokens(c);
  if (!ownerTokens) return c.json({ error: "ownerToken required" }, 400);
  const intent = c.req.query("intent") || "";
  const hour = parseInt(c.req.query("hour") ?? String(new Date().getHours()), 10);

  const [streak, suggestedIntent, avgWorkMinutes] = await Promise.all([
    intent ? getStreakForIntent(ownerTokens, intent) : Promise.resolve(0),
    getIntentByTimeOfDay(ownerTokens, hour),
    intent ? getAvgWorkTimeForIntent(ownerTokens, intent) : Promise.resolve(null),
  ]);

  return c.json({ streak, suggestedIntent, avgWorkMinutes });
});

app.post("/api/history", async (c) => {
  try {
    const body = await c.req.json();
    const { ownerToken, intent, workTime, breakTime, startedAt, endedAt, breakFraction } = body;
    if (!ownerToken || workTime == null || breakTime == null || !startedAt || !endedAt || breakFraction == null) {
      return c.json({ error: "Missing required fields", received: { ownerToken: !!ownerToken, workTime, breakTime, startedAt: !!startedAt, endedAt: !!endedAt, breakFraction } }, 400);
    }
    await saveSessionHistory({ ownerToken, intent: intent ?? null, workTime, breakTime, startedAt, endedAt, breakFraction });
    return c.json({ success: true });
  } catch (error) {
    console.error("POST /api/history error:", error);
    return c.json({ error: "Failed to save history", detail: String(error) }, 500);
  }
});

async function wipeData(c: any) {
  const body = await c.req.json();
  const user = c.get("user");
  const ownerToken = body.ownerToken as string | undefined;
  const userId = (user?.id ?? body.userId) as string | undefined;
  if (!userId || (!user && !ownerToken)) return c.json({ error: "User identity required" }, 400);

  const ownerTokens = user
    ? await getOwnerTokensForUser(user.id)
    : [ownerToken!];
  if (user && ownerToken && !ownerTokens.includes(ownerToken)) ownerTokens.push(ownerToken);
  await deleteUserData(ownerTokens, userId, user?.id);
  if (user) await deleteUserPreferences(user.id);
  return c.json({ success: true });
}

app.post("/api/data/wipe", wipeData);
app.post("/api/me/data/wipe", async (c) => {
  if (!c.get("user")) return c.json({ error: "Unauthorized" }, 401);
  return wipeData(c);
});

// For authenticated users, aggregate history across all linked owner tokens.
// The query param ownerToken is always included (handles the race window before auto-link fires).
async function resolveOwnerTokens(c: any): Promise<string[] | null> {
  const user = c.get("user");
  const queryToken: string | undefined = c.req.query("ownerToken");
  if (user) {
    const tokens = await getOwnerTokensForUser(user.id);
    if (queryToken && !tokens.includes(queryToken)) tokens.push(queryToken);
    return tokens;
  }
  if (!queryToken) return null;
  return [queryToken];
}

function resolveInsightsCacheKey(c: any): string | null {
  const user = c.get("user");
  if (user) return user.id;
  const queryToken: string | undefined = c.req.query("ownerToken");
  return queryToken ?? null;
}

app.get("/api/intents", async (c) => {
  const ownerTokens = await resolveOwnerTokens(c);
  if (!ownerTokens) return c.json({ error: "ownerToken required" }, 400);
  const intents = await getDistinctIntents(ownerTokens);
  return c.json({ intents });
});

app.get("/api/history/by-intent", async (c) => {
  const ownerTokens = await resolveOwnerTokens(c);
  if (!ownerTokens) return c.json({ error: "ownerToken required" }, 400);
  const data = await getHistoryByIntent(ownerTokens);
  return c.json({ data });
});

app.get("/api/history/timeline", async (c) => {
  const ownerTokens = await resolveOwnerTokens(c);
  if (!ownerTokens) return c.json({ error: "ownerToken required" }, 400);
  const limit = parseInt(c.req.query("limit") ?? "20", 10);
  const cursor = c.req.query("cursor") || undefined;
  const data = await getSessionTimeline(ownerTokens, limit, cursor);
  return c.json(data);
});

app.get("/api/history/aggregate", async (c) => {
  const ownerTokens = await resolveOwnerTokens(c);
  if (!ownerTokens) return c.json({ error: "ownerToken required" }, 400);
  const data = await getGlobalAggregate(ownerTokens);
  return c.json({ data });
});

app.get("/api/history/summary", async (c) => {
  const ownerTokens = await resolveOwnerTokens(c);
  const period = c.req.query("period") as "daily" | "weekly" | undefined;
  if (!ownerTokens) return c.json({ error: "ownerToken required" }, 400);
  const data = await getHistorySummary(ownerTokens, period === "weekly" ? "weekly" : "daily");
  return c.json({ data });
});

app.post("/api/history/merge-intents", async (c) => {
  const ownerTokens = await resolveOwnerTokens(c);
  if (!ownerTokens) return c.json({ error: "ownerToken required" }, 400);
  const body = await c.req.json();
  const sourceIntents: string[] = body.sourceIntents ?? [];
  const targetIntent: string = body.targetIntent ?? "";
  if (sourceIntents.length === 0) return c.json({ error: "sourceIntents must be non-empty" }, 400);
  if (!targetIntent) return c.json({ error: "targetIntent must be non-empty" }, 400);
  if (targetIntent === "(no intent)") return c.json({ error: "Cannot merge into (no intent)" }, 400);
  const rowsAffected = await mergeIntents(ownerTokens, sourceIntents, targetIntent);
  return c.json({ success: true, rowsAffected });
});

app.get("/api/history/insights", async (c) => {
  const ownerTokens = await resolveOwnerTokens(c);
  if (!ownerTokens) return c.json({ error: "ownerToken required" }, 400);
  try {
    const data = await generateInsights(ownerTokens);
    const cacheKey = resolveInsightsCacheKey(c);
    if (cacheKey) {
      await saveInsightsCache(cacheKey, JSON.stringify(data));
    }
    return c.json({ data });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message === "OPENAI_API_KEY not configured") {
      return c.json({ error: "Insights not configured" }, 501);
    }
    console.error("Insights generation error:", error);
    return c.json({ error: "Failed to generate insights" }, 502);
  }
});

app.get("/api/history/insights/latest", async (c) => {
  const cacheKey = resolveInsightsCacheKey(c);
  if (!cacheKey) return c.json({ error: "ownerToken required" }, 400);
  const cached = await getInsightsCache(cacheKey);
  if (!cached) return c.json({ data: null });
  return c.json({ data: JSON.parse(cached.data), generatedAt: cached.generatedAt });
});

// User preferences
app.get("/api/me/preferences", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const prefs = await getUserPreferences(user.id);
  return c.json(prefs);
});

app.put("/api/me/preferences", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const body = await c.req.json();
  await setUserPreferences(user.id, body);
  return c.json({ success: true });
});

// Onboarding (authenticated)
app.get("/api/me/onboarding", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const data = await getOnboarding(user.id);
  return c.json({ data });
});

app.put("/api/me/onboarding", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const body = await c.req.json();
  await saveOnboarding(user.id, body.data ?? {});
  return c.json({ success: true });
});

// Onboarding (anonymous, keyed by ownerToken)
app.get("/api/onboarding/:ownerToken", async (c) => {
  const ownerToken = c.req.param("ownerToken");
  const data = await getOnboarding(ownerToken);
  return c.json({ data });
});

app.put("/api/onboarding/:ownerToken", async (c) => {
  const ownerToken = c.req.param("ownerToken");
  const body = await c.req.json();
  await saveOnboarding(ownerToken, body.data ?? {});
  return c.json({ success: true });
});

// Onboarding migration (merge anon → auth)
app.post("/api/me/onboarding/merge", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const body = await c.req.json();
  const ownerToken: string | undefined = body.ownerToken;
  if (!ownerToken) return c.json({ error: "ownerToken required" }, 400);
  await mergeOnboarding(ownerToken, user.id);
  return c.json({ success: true });
});

// Beeminder integration proxy
app.post("/api/integrations/beeminder/datapoint", async (c) => {
  try {
    const { token, goalSlug, value, comment, timestamp, requestid } = await c.req.json();
    if (!token || !goalSlug || value == null) {
      return c.json({ error: "token, goalSlug, and value are required" }, 400);
    }
    const { addBeeminderDatapoint } = await import(
      "https://esm.town/v/cricks_unmixed4u/beeminder-api@15-main/main.tsx"
    );
    const datapoint: Record<string, unknown> = { value };
    if (comment) datapoint.comment = comment;
    if (timestamp) datapoint.timestamp = timestamp;
    if (requestid) datapoint.requestid = requestid;
    await addBeeminderDatapoint(datapoint, token, goalSlug);
    return c.json({ success: true });
  } catch (error) {
    console.error("Beeminder proxy error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Toggl Track integration proxy
app.post("/api/integrations/toggl/time-entry", async (c) => {
  try {
    const { token, workspaceId, description, start, duration } = await c.req.json();
    if (!token || !workspaceId || !start || duration == null) {
      return c.json({ error: "token, workspaceId, start, and duration are required" }, 400);
    }
    const auth = btoa(`${token}:api_token`);
    const resp = await fetch(
      `https://api.track.toggl.com/api/v9/workspaces/${workspaceId}/time_entries`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${auth}`,
        },
        body: JSON.stringify({
          workspace_id: Number(workspaceId),
          start,
          duration,
          description: description || "thirdTimer session",
          created_with: "thirdTimer",
        }),
      },
    );
    if (!resp.ok) {
      const body = await resp.text();
      console.error("Toggl time-entry proxy error:", resp.status, body);
      return c.json({ error: "Toggl API error", detail: body }, 502);
    }
    return c.json({ success: true });
  } catch (error) {
    console.error("Toggl time-entry proxy error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

app.post("/api/integrations/toggl/workspace", async (c) => {
  try {
    const { token } = await c.req.json();
    if (!token) {
      return c.json({ error: "token is required" }, 400);
    }
    const auth = btoa(`${token}:api_token`);
    const resp = await fetch("https://api.track.toggl.com/api/v9/me", {
      headers: { Authorization: `Basic ${auth}` },
    });
    if (!resp.ok) {
      const body = await resp.text();
      console.error("Toggl workspace proxy error:", resp.status, body);
      return c.json({ error: "Toggl API error", detail: body }, 502);
    }
    const data = await resp.json();
    return c.json({ workspaceId: data.default_workspace_id });
  } catch (error) {
    console.error("Toggl workspace proxy error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Public config endpoint (no auth) — frontend fetches staleness params
app.get("/api/config", async (c) => {
  const config = await getConfig();
  return c.json(config);
});

// Admin API
app.route("/api/admin", adminApp);

// Serve admin page
app.get("/admin", async (c) => {
  const html = await readFile("/src/frontend/admin.html", import.meta.url);
  return c.html(html);
});

// Serve settings page — inject auth user for frontend hydration
app.get("/settings", async (c) => {
  let html = await readFile("/src/frontend/settings.html", import.meta.url);
  const user = c.get("user") || null;
  const userScript = `<script>window.__STUDIOKARE_USER__ = ${JSON.stringify(user)};</script>`;
  html = html.replace("</head>", `${userScript}</head>`);
  return c.html(html);
});

// PWA assets
app.get("/manifest.json", (c) => serveFile("/src/frontend/manifest.json", import.meta.url));
app.get("/sw.js", (c) => serveFile("/src/frontend/sw.js", import.meta.url));
app.get("/icons/*", (c) => serveFile(`/src/frontend${c.req.path}`, import.meta.url));

// Serve static files
app.get("/src/frontend/*", (c) => serveFile(c.req.path, import.meta.url));
app.get("/src/shared/*", (c) => serveFile(c.req.path, import.meta.url));

// Serve the main app — inject auth user for frontend hydration
app.get("/", async (c) => {
  let html = await readFile("/src/frontend/index.html", import.meta.url);
  const user = c.get("user") || null;
  const userScript = `<script>window.__STUDIOKARE_USER__ = ${JSON.stringify(user)};</script>`;
  html = html.replace("</head>", `${userScript}</head>`);
  return c.html(html);
});

// Health check endpoint
app.get("/health", (c) => {
  return c.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/favicon.svg", (c) => {
  return favicon();
});
export default app.fetch;
