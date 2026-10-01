/** @jsxImportSource react */

import { useEffect, useState } from "react";
import type { GlobalAggregate, IntentEvent, IntentSummary, PeriodSummary, SessionRecord } from "../../shared/types.ts";
import { formatMinutes, relativeDate } from "../../shared/utils.ts";
import { fetchGlobalAggregate, fetchHistoryByIntent, fetchHistorySummary, fetchIntentEvents, fetchSessionTimeline, mergeIntents, sendBeeminderDatapoint, sendTogglTimeEntry } from "../utils/history-api.ts";
import { getBeeminderGoalForIntent, getBeeminderIntentGoals, getBeeminderMinutesPerUnit, getBeeminderToken, setBeeminderIntentGoals, setBeeminderMinutesPerUnit, setBeeminderToken, getTogglApiToken, setTogglApiToken, getTogglWorkspaceId, setTogglWorkspaceId } from "../utils/passphrase.ts";
import { Card, CardHeader } from "./Card.tsx";
import { InsightsTab } from "./InsightsTab.tsx";
import { Tabs } from "./ui/index.ts";

type Tab = "summary" | "by-intent" | "timeline" | "insights";

export function HistoryView({ refreshKey = 0 }: { refreshKey?: number }) {
  const [tab, setTab] = useState<Tab>("summary");
  const [intents, setIntents] = useState<IntentSummary[]>([]);
  const [dailySummary, setDailySummary] = useState<PeriodSummary[]>([]);
  const [weeklySummary, setWeeklySummary] = useState<PeriodSummary[]>([]);
  const [aggregate, setAggregate] = useState<GlobalAggregate | null>(null);
  const [timelineSessions, setTimelineSessions] = useState<SessionRecord[]>([]);
  const [intentEvents, setIntentEvents] = useState<IntentEvent[]>([]);
  const [timelineCursor, setTimelineCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [localRefresh, setLocalRefresh] = useState(0);

  const onRefresh = () => setLocalRefresh((n) => n + 1);

  useEffect(() => {
    setLoading(true);
    if (tab === "summary") {
      Promise.all([
        fetchHistorySummary("daily"),
        fetchHistorySummary("weekly"),
        fetchGlobalAggregate(),
      ]).then(([daily, weekly, agg]) => {
        setDailySummary(daily);
        setWeeklySummary(weekly);
        setAggregate(agg);
        setLoading(false);
      });
    } else if (tab === "by-intent") {
      fetchHistoryByIntent().then((data) => {
        setIntents(data);
        setLoading(false);
      });
    } else {
      setTimelineSessions([]);
      setTimelineCursor(null);
      setIntentEvents([]);
      Promise.all([fetchSessionTimeline(), fetchIntentEvents()]).then(([page, events]) => {
        setTimelineSessions(page.sessions);
        setTimelineCursor(page.nextCursor);
        setIntentEvents(events);
        setLoading(false);
      });
    }
  }, [tab, refreshKey, localRefresh]);

  const loadMore = () => {
    if (!timelineCursor || loadingMore) return;
    setLoadingMore(true);
    fetchSessionTimeline(20, timelineCursor).then((page) => {
      setTimelineSessions((prev) => [...prev, ...page.sessions]);
      setTimelineCursor(page.nextCursor);
      setLoadingMore(false);
    });
  };

  return (
    <Card>
      <CardHeader>History</CardHeader>
      <Tabs
        tabs={[
          { id: "summary", label: "Summary" },
          { id: "by-intent", label: "By Intent" },
          { id: "timeline", label: "Timeline" },
          { id: "insights", label: "ðŸ¤–-friend" },
        ]}
        activeTab={tab}
        onTabChange={(id) => setTab(id as Tab)}
        variant="pill"
        className="mb-4"
      />
      {tab === "insights" ? (
        <InsightsTab />
      ) : loading ? (
        <p className="text-sm text-gray-400 text-center py-4">Loading...</p>
      ) : tab === "summary" ? (
        <SummaryTab daily={dailySummary} weekly={weeklySummary} aggregate={aggregate} />
      ) : tab === "by-intent" ? (
        <IntentTab intents={intents} onRefresh={onRefresh} />
      ) : (
        <TimelineTab sessions={timelineSessions} intentEvents={intentEvents} hasMore={!!timelineCursor} loadingMore={loadingMore} onLoadMore={loadMore} />
      )}
    </Card>
  );
}

function AggregateHeader({ aggregate }: { aggregate: GlobalAggregate }) {
  if (aggregate.totalSessions === 0) return null;
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-4 text-center">
      <div className="bg-gray-50 rounded-lg p-2">
        <div className="text-lg font-semibold text-gray-800">{formatMinutes(aggregate.totalWorkTime)}</div>
        <div className="text-xs text-gray-500">Total Work</div>
      </div>
      <div className="bg-gray-50 rounded-lg p-2">
        <div className="text-lg font-semibold text-gray-800">{aggregate.totalSessions}</div>
        <div className="text-xs text-gray-500">Sessions</div>
      </div>
      <div className="bg-gray-50 rounded-lg p-2">
        <div className="text-lg font-semibold text-gray-800">{formatMinutes(aggregate.avgSessionLength)}</div>
        <div className="text-xs text-gray-500">Avg Session</div>
      </div>
    </div>
  );
}

function SummaryTab({ daily, weekly, aggregate }: { daily: PeriodSummary[]; weekly: PeriodSummary[]; aggregate: GlobalAggregate | null }) {
  if (daily.length === 0 && weekly.length === 0) {
    return <p className="text-sm text-gray-400 text-center py-4">No history yet. Complete a session to start tracking.</p>;
  }

  return (
    <div className="space-y-4">
      {aggregate && <AggregateHeader aggregate={aggregate} />}
      {daily.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">Daily</h4>
          <div className="space-y-1">
            {daily.map((d) => (
              <PeriodRow key={d.period} summary={d} />
            ))}
          </div>
        </div>
      )}
      {weekly.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">Weekly</h4>
          <div className="space-y-1">
            {weekly.map((w) => (
              <PeriodRow key={w.period} summary={w} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function PeriodRow({ summary }: { summary: PeriodSummary }) {
  const totalTime = summary.totalWorkTime + summary.totalBreakTime;
  const efficiency = totalTime > 0 ? Math.round((summary.totalWorkTime / totalTime) * 100) : 0;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between text-sm py-1 border-b border-gray-50">
      <span className="text-gray-700 font-medium">{summary.period}</span>
      <span className="text-gray-500">
        {formatMinutes(summary.totalWorkTime)} work Â· {summary.sessionCount} session{summary.sessionCount !== 1 ? "s" : ""} Â· {efficiency}% eff
      </span>
    </div>
  );
}

function IntentTab({ intents, onRefresh }: { intents: IntentSummary[]; onRefresh: () => void }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [mergeTarget, setMergeTarget] = useState<string>("");
  const [merging, setMerging] = useState(false);

  if (intents.length === 0) {
    return <p className="text-sm text-gray-400 text-center py-4">No history yet. Complete a session to start tracking.</p>;
  }

  const selectable = intents.filter((i) => i.intent !== "(no intent)");
  const selectedList = Array.from(selected);

  const toggleSelect = (intent: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(intent)) next.delete(intent);
      else next.add(intent);
      return next;
    });
  };

  // When selection changes, default merge target to most recently worked
  const effectiveTarget = mergeTarget && selected.has(mergeTarget)
    ? mergeTarget
    : intents.find((i) => selected.has(i.intent))?.intent ?? "";

  const handleMerge = async () => {
    const target = effectiveTarget;
    if (!target || selectedList.length < 2) return;
    const sources = selectedList.filter((i) => i !== target);
    setMerging(true);
    const ok = await mergeIntents([...sources, target], target);
    setMerging(false);
    if (ok) {
      setSelected(new Set());
      setMergeTarget("");
      onRefresh();
    }
  };

  const handleCancel = () => {
    setSelected(new Set());
    setMergeTarget("");
  };

  return (
    <div className="space-y-3">
      {selectedList.length >= 2 && (
        <div className="flex flex-wrap items-center gap-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 text-sm">
          <span className="text-blue-700">Merge {selectedList.length} intents into</span>
          <select
            value={effectiveTarget}
            onChange={(e) => setMergeTarget(e.target.value)}
            className="text-sm border border-blue-300 rounded px-2 py-0.5 bg-white text-blue-800"
          >
            {selectedList.map((intent) => (
              <option key={intent} value={intent}>{intent}</option>
            ))}
          </select>
          <button
            onClick={handleMerge}
            disabled={merging}
            className="text-xs bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {merging ? "Merging..." : "Merge"}
          </button>
          <button
            onClick={handleCancel}
            className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1"
          >
            Cancel
          </button>
        </div>
      )}
      {intents.map((item) => {
        const isSelectable = item.intent !== "(no intent)";
        const isSelected = selected.has(item.intent);
        return (
          <div key={item.intent} className="border-b border-gray-100 pb-2 flex items-start gap-2">
            {isSelectable ? (
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => toggleSelect(item.intent)}
                className="mt-1 accent-blue-600"
              />
            ) : (
              <span className="w-4" />
            )}
            <div className="flex-1">
              <div className="text-sm font-medium text-gray-800">
                {item.intent}
                <span className="text-gray-400 font-normal">
                  {" "}&mdash; {item.sessionCount} session{item.sessionCount !== 1 ? "s" : ""} over {item.daysWorked} day{item.daysWorked !== 1 ? "s" : ""}
                </span>
              </div>
              <div className="text-xs text-gray-500">
                Total: {formatMinutes(item.totalWorkTime)} Â· Avg session: {formatMinutes(item.avgSessionLength)} Â· Last worked: {relativeDate(item.lastWorked)}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function BeeminderSettings() {
  const [editing, setEditing] = useState(false);
  const [token, setToken] = useState(getBeeminderToken() ?? "");
  const [intentGoalsYaml, setIntentGoalsYaml] = useState(getBeeminderIntentGoals() ?? "");
  const [minutesPerUnit, setMinutes] = useState(String(getBeeminderMinutesPerUnit()));

  const hasToken = !!getBeeminderToken();
  const hasGoals = !!getBeeminderIntentGoals();
  const configured = hasToken && hasGoals;

  const save = () => {
    setBeeminderToken(token || null);
    setBeeminderIntentGoals(intentGoalsYaml || null);
    const parsed = parseFloat(minutesPerUnit);
    setBeeminderMinutesPerUnit(parsed > 0 ? parsed : 15);
    setEditing(false);
  };

  if (configured && !editing) {
    return (
      <div className="flex items-center justify-between text-xs text-gray-500 mb-3 px-1">
        <span>Beeminder: <strong>{hasGoals ? "configured" : "not configured"}</strong></span>
        <button onClick={() => setEditing(true)} className="text-blue-600 hover:text-blue-800">Edit</button>
      </div>
    );
  }

  return (
    <div className="mb-3 p-2 bg-gray-50 rounded-lg space-y-2">
      <div className="text-xs font-semibold text-gray-500 uppercase">Beeminder</div>
      <div className="flex flex-wrap gap-2 items-end">
        <label className="flex-1 min-w-[120px]">
          <span className="text-xs text-gray-500">Token</span>
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className="block w-full text-xs border border-gray-200 rounded px-2 py-1 mt-0.5"
            placeholder="auth token"
          />
        </label>
        <label className="flex-1 min-w-[100px]">
          <span className="text-xs text-gray-500">Intent goals (YAML)</span>
          <input
            type="text"
            value={intentGoalsYaml}
            onChange={(e) => setIntentGoalsYaml(e.target.value)}
            className="block w-full text-xs border border-gray-200 rounded px-2 py-1 mt-0.5"
            placeholder="writing: my-goal"
          />
        </label>
        <label className="w-24">
          <span className="text-xs text-gray-500">Min/unit</span>
          <input
            type="number"
            value={minutesPerUnit}
            onChange={(e) => setMinutes(e.target.value)}
            className="block w-full text-xs border border-gray-200 rounded px-2 py-1 mt-0.5"
            placeholder="15"
          />
        </label>
        <button onClick={save} className="text-xs bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700">
          Save
        </button>
        {configured && (
          <button onClick={() => setEditing(false)} className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1">
            Cancel
          </button>
        )}
      </div>
      <p className="text-xs text-gray-400">Minutes of work per +1 datapoint. Configure intent-to-goal mappings in Settings.</p>
    </div>
  );
}

function TogglSettings() {
  const [editing, setEditing] = useState(false);
  const [token, setToken] = useState(getTogglApiToken() ?? "");
  const [workspaceId, setWorkspaceId] = useState(getTogglWorkspaceId() ?? "");

  const configured = !!getTogglApiToken() && !!getTogglWorkspaceId();

  const save = () => {
    setTogglApiToken(token || null);
    setTogglWorkspaceId(workspaceId || null);
    setEditing(false);
  };

  if (configured && !editing) {
    return (
      <div className="flex items-center justify-between text-xs text-gray-500 mb-3 px-1">
        <span>Toggl Track: connected (workspace {getTogglWorkspaceId()})</span>
        <button onClick={() => setEditing(true)} className="text-blue-600 hover:text-blue-800">Edit</button>
      </div>
    );
  }

  return (
    <div className="mb-3 p-2 bg-gray-50 rounded-lg space-y-2">
      <div className="text-xs font-semibold text-gray-500 uppercase">Toggl Track</div>
      <div className="flex flex-wrap gap-2 items-end">
        <label className="flex-1 min-w-[120px]">
          <span className="text-xs text-gray-500">API Token</span>
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className="block w-full text-xs border border-gray-200 rounded px-2 py-1 mt-0.5"
            placeholder="API token"
          />
        </label>
        <label className="flex-1 min-w-[100px]">
          <span className="text-xs text-gray-500">Workspace ID</span>
          <input
            type="text"
            value={workspaceId}
            onChange={(e) => setWorkspaceId(e.target.value)}
            className="block w-full text-xs border border-gray-200 rounded px-2 py-1 mt-0.5"
            placeholder="1234567"
          />
        </label>
        <button onClick={save} className="text-xs bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700">
          Save
        </button>
        {configured && (
          <button onClick={() => setEditing(false)} className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1">
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

type TimelineItem =
  | (SessionRecord & { type: "session" })
  | (IntentEvent & { type: "intent" });

function TimelineTab({ sessions, intentEvents, hasMore, loadingMore, onLoadMore }: {
  sessions: SessionRecord[];
  intentEvents: IntentEvent[];
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  const beeminderConfigured = !!getBeeminderToken() && !!getBeeminderIntentGoals();
  const togglConfigured = !!getTogglApiToken() && !!getTogglWorkspaceId();

  // Merge sessions and intent events, sorted by timestamp descending
  const items: TimelineItem[] = [
    ...sessions.map((s) => ({ ...s, type: "session" as const })),
    ...intentEvents.map((e) => ({ ...e, type: "intent" as const })),
  ].sort((a, b) => {
    const tsA = a.type === "session" ? new Date(a.startedAt).getTime() : a.timestamp;
    const tsB = b.type === "session" ? new Date(b.startedAt).getTime() : b.timestamp;
    return tsB - tsA;
  });

  if (items.length === 0) {
    return (
      <div>
        <BeeminderSettings />
        <TogglSettings />
        <p className="text-sm text-gray-400 text-center py-4">No sessions yet. Complete a session to start tracking.</p>
      </div>
    );
  }

  return (
    <div>
      <BeeminderSettings />
      <TogglSettings />
      <div className="space-y-1">
        {items.map((item, i) =>
          item.type === "session" ? (
            <SessionRow key={`s-${item.id}`} session={item} beeminderConfigured={beeminderConfigured} togglConfigured={togglConfigured} />
          ) : (
            <IntentEventRow key={`i-${item.timestamp}-${i}`} event={item} />
          )
        )}
        {hasMore && (
          <button
            onClick={onLoadMore}
            disabled={loadingMore}
            className="w-full text-sm text-blue-600 hover:text-blue-800 py-2 disabled:text-gray-400"
          >
            {loadingMore ? "Loading..." : "Load more"}
          </button>
        )}
      </div>
    </div>
  );
}

function IntentEventRow({ event }: { event: IntentEvent }) {
  const date = new Date(event.timestamp);
  const dateStr = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const timeStr = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const label = event.eventType === "intent_set"
    ? `Set intent: ${event.intent}`
    : `Cleared intent`;

  return (
    <div className="flex items-center justify-between text-sm py-1.5 border-b border-gray-50">
      <div className="flex items-center gap-2">
        <span className="text-gray-500 text-xs w-20">{dateStr} {timeStr}</span>
        <span className="text-gray-400 text-xs italic">{label}</span>
      </div>
    </div>
  );
}

function SessionRow({ session, beeminderConfigured, togglConfigured }: { session: SessionRecord; beeminderConfigured: boolean; togglConfigured: boolean }) {
  const [sendStatus, setSendStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [togglSendStatus, setTogglSendStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [showBeeminderConfirm, setShowBeeminderConfirm] = useState(false);
  const [overrideGoal, setOverrideGoal] = useState("");
  const date = new Date(session.startedAt);
  const dateStr = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const timeStr = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  // Get the mapped goal for this session's intent
  const mappedGoal = beeminderConfigured ? getBeeminderGoalForIntent(session.intent) : null;
  const canSendToBeeminder = !!mappedGoal;

  // Initialize override with mapped goal when opening confirmation
  const handleOpenBeeminderConfirm = () => {
    setOverrideGoal(mappedGoal || "");
    setShowBeeminderConfirm(true);
  };

  const handleSend = async () => {
    const goalToUse = overrideGoal.trim() || mappedGoal;
    if (!goalToUse) return;
    
    setSendStatus("sending");
    setShowBeeminderConfirm(false);
    
    const token = getBeeminderToken()!;
    const minutesPerUnit = getBeeminderMinutesPerUnit();
    const value = session.workTime / minutesPerUnit;
    const comment = session.intent || "thirdTimer session";
    const timestamp = Math.floor(new Date(session.startedAt).getTime() / 1000);
    const requestid = `thirdtimer-${session.id}`;

    const ok = await sendBeeminderDatapoint({ token, goalSlug: goalToUse, value, comment, timestamp, requestid });
    setSendStatus(ok ? "success" : "error");
  };

  const handleTogglSend = async () => {
    setTogglSendStatus("sending");
    const token = getTogglApiToken()!;
    const workspaceId = getTogglWorkspaceId()!;
    const description = session.intent || "thirdTimer session";
    const start = session.startedAt;
    const duration = Math.round(session.workTime * 60);

    const ok = await sendTogglTimeEntry({ token, workspaceId, description, start, duration });
    setTogglSendStatus(ok ? "success" : "error");
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-y-1 text-sm py-1.5 border-b border-gray-50">
      <div className="flex items-center gap-2">
        <span className="text-gray-500 text-xs w-20">{dateStr} {timeStr}</span>
        {session.intent && (
          <span className="inline-block bg-blue-50 text-blue-700 text-xs px-1.5 py-0.5 rounded">
            {session.intent}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <span className="text-gray-700 font-medium">{formatMinutes(session.workTime)}</span>
        {/* Beeminder button: only show if intent has a mapped goal */}
        {canSendToBeeminder && (
          showBeeminderConfirm ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={overrideGoal}
                onChange={(e) => setOverrideGoal(e.target.value)}
                placeholder={mappedGoal ?? "goal-slug"}
                className="w-24 text-xs px-1 py-0.5 border border-blue-300 rounded"
              />
              <button
                onClick={handleSend}
                disabled={sendStatus === "sending"}
                className="text-xs px-1.5 py-0.5 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {sendStatus === "sending" ? "..." : "\u2713"}
              </button>
              <button
                onClick={() => setShowBeeminderConfirm(false)}
                className="text-xs px-1 py-0.5 text-gray-400 hover:text-gray-600"
              >
                \u2717
              </button>
            </div>
          ) : (
            <button
              onClick={handleOpenBeeminderConfirm}
              disabled={sendStatus === "sending" || sendStatus === "success"}
              className="text-xs px-1.5 py-0.5 rounded border border-gray-200 hover:bg-gray-50 disabled:opacity-50"
              title={`Send to ${mappedGoal}`}
            >
              {sendStatus === "idle" && `\u2192 ${mappedGoal}`}
              {sendStatus === "sending" && "..."}
              {sendStatus === "success" && "\u2713"}
              {sendStatus === "error" && "\u2717"}
            </button>
          )
        )}
        {togglConfigured && (
          <button
            onClick={handleTogglSend}
            disabled={togglSendStatus === "sending" || togglSendStatus === "success"}
            className="text-xs px-1.5 py-0.5 rounded border border-gray-200 hover:bg-gray-50 disabled:opacity-50"
            title="Send to Toggl Track"
          >
            {togglSendStatus === "idle" && "\u2192 TG"}
            {togglSendStatus === "sending" && "..."}
            {togglSendStatus === "success" && "\u2713"}
            {togglSendStatus === "error" && "\u2717"}
          </button>
        )}
      </div>
    </div>
  );
}


