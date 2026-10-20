import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */

import { useEffect, useState } from "react";
import type { GlobalAggregate, PeriodSummary, SessionRecord } from "../../shared/types.ts";
import { formatMinutes } from "../../shared/utils.ts";
import { fetchGlobalAggregate, fetchHistorySummary, fetchSessionTimeline } from "../utils/history-api.ts";
import { Card, CardHeader } from "./Card.tsx";
import { Tabs } from "./ui/index.ts";

type Tab = "summary" | "timeline";

export function HistoryView({ refreshKey = 0 }: { refreshKey?: number }) {
  const [tab, setTab] = useState<Tab>("summary");
  const [dailySummary, setDailySummary] = useState<PeriodSummary[]>([]);
  const [weeklySummary, setWeeklySummary] = useState<PeriodSummary[]>([]);
  const [aggregate, setAggregate] = useState<GlobalAggregate | null>(null);
  const [timelineSessions, setTimelineSessions] = useState<SessionRecord[]>([]);
  const [timelineCursor, setTimelineCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);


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
    } else {
      setTimelineSessions([]);
      setTimelineCursor(null);
      fetchSessionTimeline().then((page) => {
        setTimelineSessions(page.sessions);
        setTimelineCursor(page.nextCursor);
        setLoading(false);
      });
    }
  }, [tab, refreshKey]);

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
    <Card layoutId={layoutEditingBuild ? "history-view-card-31f38b" : undefined}>
      <CardHeader layoutId={layoutEditingBuild ? "history-view-history-db4a30" : undefined}>History</CardHeader>
      <Tabs
        tabs={[
          { id: "summary", label: "Summary" },
          { id: "timeline", label: "Timeline" },
        ]}
        activeTab={tab}
        onTabChange={(id) => setTab(id as Tab)}
        variant="pill"
        className="workspace-tabs mb-4"
      />
      {loading ? (
        <p className="text-sm text-gray-400 text-center py-4" data-layout-id={layoutEditingBuild ? "history-view-loading-189ed2" : undefined}>Loading...</p>
      ) : tab === "summary" ? (
        <SummaryTab daily={dailySummary} weekly={weeklySummary} aggregate={aggregate} />
      ) : (
        <TimelineTab sessions={timelineSessions} hasMore={!!timelineCursor} loadingMore={loadingMore} onLoadMore={loadMore} />
      )}
    </Card>
  );
}

function AggregateHeader({ aggregate }: { aggregate: GlobalAggregate }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-4 text-center" data-layout-id={layoutEditingBuild ? "aggregate-heade-grid-cols-3-9f1229" : undefined}>
      <div className="metric history-summary-stat" data-layout-id={layoutEditingBuild ? "aggregate-heade-history-summary-af5af1" : undefined}>
        <div className="text-lg font-semibold text-gray-800" data-layout-id={layoutEditingBuild ? "aggregate-heade-div-f5dea5" : undefined}>{formatMinutes(aggregate.totalWorkTime)}</div>
        <div className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "aggregate-heade-total-work-f6d5cc" : undefined}>Total Work</div>
      </div>
      <div className="metric history-summary-stat" data-layout-id={layoutEditingBuild ? "aggregate-heade-history-summary-c87573" : undefined}>
        <div className="text-lg font-semibold text-gray-800" data-layout-id={layoutEditingBuild ? "aggregate-heade-div-c075e9" : undefined}>{aggregate.totalSessions}</div>
        <div className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "aggregate-heade-sessions-40fde0" : undefined}>Sessions</div>
      </div>
      <div className="metric history-summary-stat" data-layout-id={layoutEditingBuild ? "aggregate-heade-history-summary-65551a" : undefined}>
        <div className="text-lg font-semibold text-gray-800" data-layout-id={layoutEditingBuild ? "aggregate-heade-div-f79925" : undefined}>{formatMinutes(aggregate.avgSessionLength)}</div>
        <div className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "aggregate-heade-avg-session-85accc" : undefined}>Avg Session</div>
      </div>
    </div>
  );
}

function SummaryTab({ daily, weekly, aggregate }: { daily: PeriodSummary[]; weekly: PeriodSummary[]; aggregate: GlobalAggregate | null }) {
  if (daily.length === 0 && weekly.length === 0) {
    return <p className="text-sm text-gray-400 text-center py-4" data-layout-id={layoutEditingBuild ? "summary-tab-no-history-yet-c-50c123" : undefined}>No history yet. Complete a session to start tracking.</p>;
  }

  return (
    <div className="space-y-4" data-layout-id={layoutEditingBuild ? "summary-tab-div-3bc00e" : undefined}>
      {aggregate && <AggregateHeader aggregate={aggregate} />}
      {daily.length > 0 && (
        <div data-layout-id={layoutEditingBuild ? "summary-tab-div-4617f4" : undefined}>
          <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2" data-layout-id={layoutEditingBuild ? "summary-tab-daily-130834" : undefined}>Daily</h4>
          <div className="space-y-1" data-layout-id={layoutEditingBuild ? "summary-tab-div-99967e" : undefined}>
            {daily.map((d) => (
              <PeriodRow key={d.period} summary={d} />
            ))}
          </div>
        </div>
      )}
      {weekly.length > 0 && (
        <div data-layout-id={layoutEditingBuild ? "summary-tab-div-d798da" : undefined}>
          <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2" data-layout-id={layoutEditingBuild ? "summary-tab-weekly-82707a" : undefined}>Weekly</h4>
          <div className="space-y-1" data-layout-id={layoutEditingBuild ? "summary-tab-div-9893fd" : undefined}>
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
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between text-sm py-1 border-b border-gray-50" data-layout-id={layoutEditingBuild ? "period-row-flex-col-b22e08" : undefined}>
      <span className="text-gray-700 font-medium" data-layout-id={layoutEditingBuild ? "period-row-span-e7464d" : undefined}>{summary.period}</span>
      <span className="text-gray-500" data-layout-id={layoutEditingBuild ? "period-row-work-session-eff-c6bd97" : undefined}>
        {formatMinutes(summary.totalWorkTime)} work · {summary.sessionCount} session{summary.sessionCount !== 1 ? "s" : ""} · {efficiency}% eff
      </span>
    </div>
  );
}

function TimelineTab({ sessions, hasMore, loadingMore, onLoadMore }: {
  sessions: SessionRecord[];
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  const items = [...sessions].sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());

  if (items.length === 0) {
    return (
      <div data-layout-id={layoutEditingBuild ? "timeline-tab-div-e9ce38" : undefined}>
        <p className="text-sm text-gray-400 text-center py-4" data-layout-id={layoutEditingBuild ? "timeline-tab-no-sessions-yet-37eed8" : undefined}>No sessions yet. Complete a session to start tracking.</p>
      </div>
    );
  }

  return (
    <div data-layout-id={layoutEditingBuild ? "timeline-tab-div-f6e316" : undefined}>
      <div className="space-y-1" data-layout-id={layoutEditingBuild ? "timeline-tab-div-3376f5" : undefined}>
        {items.map((session) => (
          <SessionRow key={`s-${session.id}`} session={session} />
        ))}
        {hasMore && (
          <button
            onClick={onLoadMore}
            disabled={loadingMore}
            className="w-full text-sm text-blue-600 hover:text-blue-800 py-2 disabled:text-gray-400"
           data-layout-id={layoutEditingBuild ? "timeline-tab-w-full-666d7b" : undefined}>
            {loadingMore ? "Loading..." : "Load more"}
          </button>
        )}
      </div>
    </div>
  );
}

function SessionRow({ session }: { session: SessionRecord }) {
  const date = new Date(session.startedAt);
  const dateStr = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const timeStr = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  return (
    <div className="flex flex-wrap items-center justify-between gap-y-1 text-sm py-1.5 border-b border-gray-50" data-layout-id={layoutEditingBuild ? "session-row-flex-wrap-d43b3f" : undefined}>
      <div className="flex items-center gap-2" data-layout-id={layoutEditingBuild ? "session-row-div-eae8fb" : undefined}>
        <span className="text-gray-500 text-xs w-20" data-layout-id={layoutEditingBuild ? "session-row-w-20-e49c23" : undefined}>{dateStr} {timeStr}</span>
        <span className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "session-row-span-25466c" : undefined}>{String(session.id).startsWith("focus:") ? "Focus interval" : "Session"}</span>
      </div>
      <div className="flex items-center gap-2" data-layout-id={layoutEditingBuild ? "session-row-div-ffbe24" : undefined}>
        <span className="text-gray-700 font-medium" data-layout-id={layoutEditingBuild ? "session-row-span-d5fe5f" : undefined}>{formatMinutes(session.workTime)}</span>
      </div>
    </div>
  );
}


