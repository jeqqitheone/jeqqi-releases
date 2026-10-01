/** @jsxImportSource react */

import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Container, Input, Label, Table, Tabs } from "./components/ui/index.ts";
import type { Column } from "./components/ui/index.ts";

// --- Helpers ---

function getToken(): string | null {
  return localStorage.getItem("admin_token");
}

function setToken(token: string) {
  localStorage.setItem("admin_token", token);
}

function clearToken() {
  localStorage.removeItem("admin_token");
}

async function adminFetch(path: string, options: RequestInit = {}) {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(`/api/admin${path}`, { ...options, headers });
  if (res.status === 401) {
    clearToken();
    window.location.reload();
    throw new Error("Unauthorized");
  }
  return res;
}

function formatMinutes(mins: number): string {
  if (mins < 1) return `${Math.round(mins * 60)}s`;
  if (mins < 60) return `${mins.toFixed(1)}m`;
  return `${(mins / 60).toFixed(1)}h`;
}

function formatTimestamp(ts: number | string | null): string {
  if (ts == null) return "â€”";
  const d = typeof ts === "number" ? new Date(ts) : new Date(ts);
  return d.toLocaleString();
}

// --- Login Form ---

function LoginForm({ onLogin }: { onLogin: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Login failed");
        return;
      }
      const { token } = await res.json();
      setToken(token);
      onLogin();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen">
      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-lg shadow-md w-full max-w-sm">
        <h1 className="text-xl font-bold mb-6 text-center">Admin Login</h1>
        {error && <div className="bg-red-100 text-red-700 p-2 rounded mb-4 text-sm">{error}</div>}
        <Input
          type="password"
          value={password}
          onChange={setPassword}
          placeholder="Admin password"
          className="w-full mb-4"
          autoFocus
        />
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Logging in..." : "Log in"}
        </button>
      </form>
    </div>
  );
}

// --- Sessions Tab ---

function EditableNameCell({ value, onSave }: { value: string | null; onSave: (name: string | null) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");

  if (!editing) {
    return (
      <span
        className="text-xs cursor-pointer hover:underline"
        onClick={() => { setDraft(value ?? ""); setEditing(true); }}
      >
        {value || "â€”"}
      </span>
    );
  }

  return (
    <input
      type="text"
      className="text-xs border rounded px-1 py-0.5 w-full"
      value={draft}
      autoFocus
      onInput={(e) => setDraft((e.target as HTMLInputElement).value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          const trimmed = draft.trim();
          onSave(trimmed || null);
          setEditing(false);
        } else if (e.key === "Escape") {
          setEditing(false);
        }
      }}
      onBlur={() => {
        const trimmed = draft.trim();
        onSave(trimmed || null);
        setEditing(false);
      }}
    />
  );
}

function SessionsTab() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [checked, setChecked] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await adminFetch("/sessions");
    const data = await res.json();
    setSessions(data.sessions);
    setChecked([]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggleCheck = (id: string) => {
    setChecked((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleMerge = async () => {
    if (checked.length < 2) return;
    const [winnerId, ...loserIds] = checked;
    const confirmed = confirm(
      `Merge ${loserIds.length} session(s) into ${winnerId}? The first-checked session is the winner. The others will be removed.`
    );
    if (!confirmed) return;
    await adminFetch("/sessions/merge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ winnerId, loserIds }),
    });
    load();
  };

  const handleStop = async (userId: string) => {
    if (!confirm(`Stop session for ${userId}? This resets to idle but keeps the row.`)) return;
    await adminFetch(`/sessions/${encodeURIComponent(userId)}/stop`, { method: "POST" });
    load();
  };

  const handleDelete = async (userId: string) => {
    if (!confirm(`Delete session for ${userId}?`)) return;
    await adminFetch(`/sessions/${encodeURIComponent(userId)}`, { method: "DELETE" });
    setSessions((prev) => prev.filter((s) => s.userId !== userId));
  };

  const columns: Column<any>[] = [
    {
      key: "_check",
      header: "",
      render: (s) => (
        <input
          type="checkbox"
          checked={checked.includes(s.userId)}
          onChange={() => toggleCheck(s.userId)}
        />
      ),
    },
    { key: "userId", header: "User ID", render: (s) => <span className="font-mono text-xs max-w-[140px] truncate block" title={s.userId}>{s.userId}</span> },
    { key: "displayName", header: "Name", render: (s) => (
      <EditableNameCell
        value={s.displayName}
        onSave={async (name) => {
          setSessions((prev) => prev.map((x) => x.userId === s.userId ? { ...x, displayName: name } : x));
          await adminFetch(`/sessions/${encodeURIComponent(s.userId)}/display-name`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ displayName: name }),
          });
        }}
      />
    )},
    { key: "mode", header: "Mode" },
    { key: "sessionIntent", header: "Intent", render: (s) => s.sessionIntent || "â€”" },
    { key: "passphrase", header: "Passphrase", render: (s) => <span className="font-mono text-xs">{s.passphrase || "â€”"}</span> },
    { key: "workStartTime", header: "Work Start", render: (s) => <span className="text-xs">{formatTimestamp(s.workStartTime)}</span> },
    { key: "sessionStartedAt", header: "Session Start", render: (s) => <span className="text-xs">{formatTimestamp(s.sessionStartedAt)}</span> },
    {
      key: "_actions", header: "", render: (s) => (
        <span className="flex gap-2">
          {s.mode !== "idle" && (
            <button onClick={() => handleStop(s.userId)} className="text-yellow-600 hover:text-yellow-800 text-xs">Stop</button>
          )}
          <button onClick={() => handleDelete(s.userId)} className="text-red-600 hover:text-red-800 text-xs">Delete</button>
        </span>
      ),
    },
  ];

  return (
    <div>
      {checked.length >= 2 && (
        <div className="px-4 pt-4">
          <button
            onClick={handleMerge}
            className="bg-red-600 text-white px-4 py-2 rounded text-sm hover:bg-red-700"
          >
            Merge sessions
          </button>
          <span className="ml-3 text-xs text-gray-500">
            First checked is the winner; rest will be merged into it.
          </span>
        </div>
      )}
      <Table
        columns={columns}
        data={sessions}
        rowKey={(s) => s.userId}
        loading={loading}
        emptyMessage="No sessions."
      />
    </div>
  );
}

// --- Groups Tab ---

function GroupsTab() {
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await adminFetch("/groups");
    const data = await res.json();
    setGroups(data.groups);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleDissolve = async (passphrase: string) => {
    if (!confirm(`Dissolve group "${passphrase}"? Members will be ungrouped.`)) return;
    await adminFetch(`/groups/${encodeURIComponent(passphrase)}`, { method: "DELETE" });
    setGroups((prev) => prev.filter((g) => g.passphrase !== passphrase));
  };

  const columns: Column<any>[] = [
    { key: "passphrase", header: "Passphrase", render: (g) => <span className="font-mono">{g.passphrase}</span> },
    { key: "memberCount", header: "Members" },
    { key: "members", header: "Member Names", render: (g) => <span className="text-xs max-w-[300px] truncate block" title={g.members}>{g.members}</span> },
    {
      key: "_actions", header: "", render: (g) => (
        <button onClick={() => handleDissolve(g.passphrase)} className="text-red-600 hover:text-red-800 text-xs">Dissolve</button>
      ),
    },
  ];

  return (
    <Table
      columns={columns}
      data={groups}
      rowKey={(g) => g.passphrase}
      loading={loading}
      emptyMessage="No groups."
    />
  );
}

// --- History Tab ---

function HistoryTab() {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await adminFetch("/history");
    const data = await res.json();
    setHistory(data.history);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this history entry?")) return;
    await adminFetch(`/history/${id}`, { method: "DELETE" });
    setHistory((prev) => prev.filter((h) => h.id !== id));
  };

  const columns: Column<any>[] = [
    { key: "id", header: "ID", render: (h) => <span className="text-xs">{h.id}</span> },
    { key: "intent", header: "Intent", render: (h) => h.intent || "â€”" },
    { key: "workTime", header: "Work", render: (h) => formatMinutes(h.workTime) },
    { key: "breakTime", header: "Break", render: (h) => formatMinutes(h.breakTime) },
    { key: "startedAt", header: "Started", render: (h) => <span className="text-xs">{formatTimestamp(h.startedAt)}</span> },
    { key: "endedAt", header: "Ended", render: (h) => <span className="text-xs">{formatTimestamp(h.endedAt)}</span> },
    {
      key: "_actions", header: "", render: (h) => (
        <button onClick={() => handleDelete(h.id)} className="text-red-600 hover:text-red-800 text-xs">Delete</button>
      ),
    },
  ];

  return (
    <Table
      columns={columns}
      data={history}
      rowKey={(h) => h.id}
      loading={loading}
      emptyMessage="No history."
    />
  );
}

// --- Users Tab ---

function UsersTab() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [checked, setChecked] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await adminFetch("/users");
    const data = await res.json();
    setUsers(data.users);
    setChecked([]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggleCheck = (id: string) => {
    setChecked((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleMerge = async () => {
    if (checked.length !== 2) return;
    const [winnerId, loserId] = checked;
    const winner = users.find((u) => u.id === winnerId);
    const loser = users.find((u) => u.id === loserId);
    if (!winner || !loser) return;
    const confirmed = confirm(
      `Merge ${loser.email} into ${winner.email}? The first-checked user is the winner and keeps their account. The other's history will be re-attributed and their account deleted.`
    );
    if (!confirmed) return;
    await adminFetch("/users/merge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ winnerId, loserId }),
    });
    load();
  };

  const columns: Column<any>[] = [
    {
      key: "_check",
      header: "",
      render: (u) => (
        <input
          type="checkbox"
          checked={checked.includes(u.id)}
          onChange={() => toggleCheck(u.id)}
          disabled={checked.length === 2 && !checked.includes(u.id)}
        />
      ),
    },
    { key: "email", header: "Email", render: (u) => <span className="text-sm">{u.email}</span> },
    { key: "createdAt", header: "Created", render: (u) => <span className="text-xs">{formatTimestamp(u.createdAt)}</span> },
    { key: "tokenCount", header: "Owner Tokens", render: (u) => <span className="text-xs">{u.tokenCount}</span> },
  ];

  return (
    <div>
      {checked.length === 2 && (
        <div className="px-4 pt-4">
          <button
            onClick={handleMerge}
            className="bg-red-600 text-white px-4 py-2 rounded text-sm hover:bg-red-700"
          >
            Merge selected
          </button>
          <span className="ml-3 text-xs text-gray-500">
            First checked is the winner; second checked will be deleted.
          </span>
        </div>
      )}
      <Table
        columns={columns}
        data={users}
        rowKey={(u) => u.id}
        loading={loading}
        emptyMessage="No users."
      />
    </div>
  );
}

// --- Event Log Tab ---

function EventLogTab() {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await adminFetch("/events");
    const data = await res.json();
    setEvents(data.events);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this event?")) return;
    await adminFetch(`/events/${id}`, { method: "DELETE" });
    setEvents((prev) => prev.filter((e) => e.id !== id));
  };

  const eventLabels: Record<string, string> = {
    work_started: "Started working",
    break_started: "Took a break",
    work_resumed: "Resumed working",
    pause_started: "Paused work",
    big_break_started: "Big break",
    session_reset: "Session reset",
    break_fraction_changed: "Fraction changed",
    intent_set: "Set intent",
    intent_cleared: "Cleared intent",
    tagtime_ping: "TagTime ping",
  };

  const columns: Column<any>[] = [
    { key: "id", header: "ID", render: (e) => <span className="text-xs">{e.id}</span> },
    { key: "displayName", header: "User", render: (e) => <span className="text-xs">{e.displayName || e.userId.slice(0, 12)}</span> },
    { key: "eventType", header: "Event", render: (e) => <span className="text-xs">{eventLabels[e.eventType] ?? e.eventType}</span> },
    { key: "timestamp", header: "Time", render: (e) => <span className="text-xs">{formatTimestamp(e.timestamp)}</span> },
    { key: "metadata", header: "Metadata", render: (e) => <span className="text-xs font-mono max-w-[200px] truncate block" title={e.metadata || ""}>{e.metadata || "â€”"}</span> },
    { key: "passphrase", header: "Group", render: (e) => <span className="text-xs font-mono">{e.passphrase || "â€”"}</span> },
    {
      key: "_actions", header: "", render: (e) => (
        <button onClick={() => handleDelete(e.id)} className="text-red-600 hover:text-red-800 text-xs">Delete</button>
      ),
    },
  ];

  return (
    <Table
      columns={columns}
      data={events}
      rowKey={(e) => e.id}
      loading={loading}
      emptyMessage="No events."
    />
  );
}

// --- TagTime Tab ---

import { nextPingAfter, resetCache } from "../shared/tagtime.ts";

function TagTimeTab() {
  const TEST_VECTORS = [1533748817, 1533754341, 1533758980, 1533759940];

  // Run verification against rimple reference
  const verificationResults: { input: number; expected: number; got: number; pass: boolean }[] = [];
  resetCache();
  for (let i = 0; i < TEST_VECTORS.length - 1; i++) {
    const prev = TEST_VECTORS[i];
    const expected = TEST_VECTORS[i + 1];
    const result = nextPingAfter(prev + 1);
    verificationResults.push({ input: prev, expected, got: result.time, pass: result.time === expected });
  }

  // Check init: nextPingAfter at the exact epoch ping
  resetCache();
  const initResult = nextPingAfter(TEST_VECTORS[0]);
  const initPass = initResult.time === TEST_VECTORS[0];

  // Current schedule info
  const nowSec = Math.floor(Date.now() / 1000);
  resetCache();
  const nextPing = nextPingAfter(nowSec);

  // Find last ping (ping before now)
  resetCache();
  let lastPingTime = TEST_VECTORS[0];
  {
    let cur = nextPingAfter(nowSec - 86400); // start from 1 day ago
    let prev = cur;
    while (cur.time <= nowSec) {
      prev = cur;
      cur = nextPingAfter(cur.time + 1);
    }
    lastPingTime = prev.time;
  }

  // Recent past pings (last 5)
  const pastPings: number[] = [];
  {
    resetCache();
    // Walk back from lastPingTime to collect 5
    const candidates: number[] = [];
    let cur = nextPingAfter(lastPingTime - 5 * 2700 * 3); // generous lookback
    while (cur.time <= nowSec) {
      candidates.push(cur.time);
      cur = nextPingAfter(cur.time + 1);
    }
    pastPings.push(...candidates.slice(-5));
  }

  // Next 5 future pings
  const futurePings: number[] = [];
  {
    let cur = nextPing;
    for (let i = 0; i < 5; i++) {
      futurePings.push(cur.time);
      cur = nextPingAfter(cur.time + 1);
    }
  }

  const fmtTime = (unixSec: number) => new Date(unixSec * 1000).toLocaleString();

  return (
    <div className="p-4 space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-2">Schedule Verification (rimple test vectors)</h3>
        <div className="space-y-1 text-sm">
          <div className="flex items-center gap-2">
            <span className={initPass ? "text-green-600" : "text-red-600"}>{initPass ? "PASS" : "FAIL"}</span>
            <span className="font-mono text-xs">init({TEST_VECTORS[0]}) = {initResult.time}</span>
          </div>
          {verificationResults.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className={r.pass ? "text-green-600" : "text-red-600"}>{r.pass ? "PASS" : "FAIL"}</span>
              <span className="font-mono text-xs">
                nextPingAfter({r.input} + 1) = {r.got}
                {!r.pass && <span className="text-red-500"> (expected {r.expected})</span>}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-2">Current Schedule</h3>
        <div className="text-sm space-y-1">
          <div><span className="text-gray-500">Next ping:</span> {fmtTime(nextPing.time)} <span className="text-xs text-gray-400">({nextPing.time})</span></div>
          <div><span className="text-gray-500">Last ping:</span> {fmtTime(lastPingTime)} <span className="text-xs text-gray-400">({lastPingTime})</span></div>
          <div><span className="text-gray-500">LCG state:</span> <span className="font-mono text-xs">{nextPing.state}</span></div>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-2">Recent Pings</h3>
        <div className="text-sm space-y-0.5">
          {pastPings.map((t) => (
            <div key={t} className="font-mono text-xs text-gray-600">{fmtTime(t)} <span className="text-gray-400">({t})</span></div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-2">Upcoming Pings</h3>
        <div className="text-sm space-y-0.5">
          {futurePings.map((t) => (
            <div key={t} className="font-mono text-xs text-gray-600">{fmtTime(t)} <span className="text-gray-400">({t})</span></div>
          ))}
        </div>
      </div>
    </div>
  );
}

// --- Settings Tab ---

const PRESETS: Record<string, { label: string; description: string; values: Record<string, string> }> = {
  test: {
    label: "Test values",
    description: "Low thresholds & fast decay â€” staleness triggers within seconds",
    values: {
      wBreaks: "0.6", wTime: "0.4", tauBreaks: "1.0", tauTime: "2.0",
      showThresholdWorking: "0.3", showThresholdBreaking: "0.1", prominentThreshold: "0.2",
    },
  },
  realistic: {
    label: "Realistic values",
    description: "Production defaults â€” staleness builds over ~90 min / 2 breaks",
    values: {
      wBreaks: "0.6", wTime: "0.4", tauBreaks: "2.0", tauTime: "90.0",
      showThresholdWorking: "0.8", showThresholdBreaking: "0.3", prominentThreshold: "0.6",
    },
  },
};

const STALENESS_FIELDS = [
  { key: "wBreaks", label: "Weight: breaks (wBreaks)", default: "0.6", group: "Computation", help: "How much break count contributes to staleness (0â€“1). Higher = breaks matter more." },
  { key: "wTime", label: "Weight: time (wTime)", default: "0.4", group: "Computation", help: "How much elapsed time contributes to staleness (0â€“1). Should sum to 1 with wBreaks." },
  { key: "tauBreaks", label: "Tau: breaks (tauBreaks)", default: "2.0", group: "Computation", help: "Break count decay constant. Lower = staleness rises faster per break." },
  { key: "tauTime", label: "Tau: time in minutes (tauTime)", default: "90.0", group: "Computation", help: "Time decay constant in minutes. Lower = staleness rises faster over time." },
  { key: "showThresholdWorking", label: "Show threshold (working)", default: "0.8", group: "Display", help: "Minimum staleness to show the hint while working." },
  { key: "showThresholdBreaking", label: "Show threshold (breaking)", default: "0.3", group: "Display", help: "Minimum staleness to show the hint while on a break." },
  { key: "prominentThreshold", label: "Prominent threshold", default: "0.6", group: "Display", help: "Staleness level at which the hint becomes visually prominent (yellow) during breaks." },
] as const;

function SettingsTab() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch("/config");
      const data = await res.json();
      setValues(data.config || {});
      setSaved(data.config || {});
    } catch {
      setFeedback({ type: "error", message: "Failed to load config" });
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const changed = STALENESS_FIELDS.filter((f) => {
        const current = values[f.key] ?? "";
        const prev = saved[f.key] ?? "";
        return current !== prev;
      });
      for (const field of changed) {
        await adminFetch("/config", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: field.key, value: values[field.key] }),
        });
      }
      setSaved({ ...values });
      setFeedback({ type: "success", message: `Saved ${changed.length} change${changed.length !== 1 ? "s" : ""}.` });
    } catch {
      setFeedback({ type: "error", message: "Failed to save config" });
    }
    setSaving(false);
  };

  if (loading) return <p className="p-4 text-gray-500">Loading...</p>;

  const groups = [...new Set(STALENESS_FIELDS.map((f) => f.group))];

  const hasChanges = STALENESS_FIELDS.some((f) => (values[f.key] ?? "") !== (saved[f.key] ?? ""));

  const applyPreset = (presetKey: string) => {
    setValues((prev) => ({ ...prev, ...PRESETS[presetKey].values }));
  };

  return (
    <div className="p-4 space-y-6">
      <p className="text-sm text-gray-600">
        Staleness measures how likely it is that a user's stated intent has gone stale.
        It combines break count and elapsed time via{" "}
        <code className="text-xs bg-gray-100 px-1 rounded">staleness = wBreaks * (1 âˆ’ e<sup>âˆ’breaks/tauBreaks</sup>) + wTime * (1 âˆ’ e<sup>âˆ’minutes/tauTime</sup>)</code>.
        When staleness crosses a display threshold, the app shows a "still working on â€¦?" hint.
      </p>

      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-2">Presets</h3>
        <div className="flex gap-2">
          {Object.entries(PRESETS).map(([key, preset]) => (
            <button
              key={key}
              onClick={() => applyPreset(key)}
              title={preset.description}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded hover:bg-gray-50"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {groups.map((group) => (
        <div key={group}>
          <h3 className="text-sm font-semibold text-gray-700 mb-2">{group}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {STALENESS_FIELDS.filter((f) => f.group === group).map((field) => (
              <div key={field.key}>
                <Label hint={field.help}>{field.label}</Label>
                <Input
                  type="number"
                  step="any"
                  value={values[field.key] ?? ""}
                  placeholder={field.default}
                  onChange={(v) => setValues((prev) => ({ ...prev, [field.key]: v }))}
                  size="sm"
                  className="w-full"
                />
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving || !hasChanges}
          className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save"}
        </button>
        {feedback && (
          <span className={`text-sm ${feedback.type === "success" ? "text-green-600" : "text-red-600"}`}>
            {feedback.message}
          </span>
        )}
      </div>
    </div>
  );
}

// --- Admin Dashboard ---

function AdminDashboard() {
  const [tab, setTab] = useState<"sessions" | "groups" | "history" | "events" | "settings" | "users" | "tagtime">("sessions");

  const handleLogout = async () => {
    try { await adminFetch("/logout", { method: "POST" }); } catch {}
    clearToken();
    window.location.reload();
  };

  const tabs = [
    { id: "sessions" as const, label: "Sessions" },
    { id: "groups" as const, label: "Groups" },
    { id: "history" as const, label: "History" },
    { id: "events" as const, label: "Event Log" },
    { id: "settings" as const, label: "Settings" },
    { id: "users" as const, label: "Users" },
    { id: "tagtime" as const, label: "TagTime" },
  ];

  return (
    <Container size="lg">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Admin Dashboard</h1>
        <button onClick={handleLogout} className="text-sm text-gray-500 hover:text-gray-700">Log out</button>
      </div>

      <Tabs
        tabs={tabs}
        activeTab={tab}
        onTabChange={(id) => setTab(id as typeof tab)}
        variant="underline"
        className="mb-4"
      />

      <div className="bg-white rounded-lg shadow">
        {tab === "sessions" && <SessionsTab />}
        {tab === "groups" && <GroupsTab />}
        {tab === "history" && <HistoryTab />}
        {tab === "events" && <EventLogTab />}
        {tab === "settings" && <SettingsTab />}
        {tab === "users" && <UsersTab />}
        {tab === "tagtime" && <TagTimeTab />}
      </div>
    </Container>
  );
}

// --- App Root ---

function App() {
  const [authenticated, setAuthenticated] = useState(!!getToken());

  if (!authenticated) {
    return <LoginForm onLogin={() => setAuthenticated(true)} />;
  }

  return <AdminDashboard />;
}

const root = createRoot(document.getElementById("root")!);
root.render(<App />);


