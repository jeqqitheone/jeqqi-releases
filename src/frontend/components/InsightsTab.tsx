/** @jsxImportSource react */

import { useEffect, useState } from "react";
import type { GoalRecommendation, InsightsResponse, RecommendationAction } from "../../shared/types.ts";
import { formatMinutes } from "../../shared/utils.ts";
import { fetchInsights, fetchLatestInsights, mergeIntents } from "../utils/history-api.ts";

const typeStyles: Record<GoalRecommendation["type"], { bg: string; text: string; label: string }> = {
  dormant_intent: { bg: "bg-amber-50", text: "text-amber-700", label: "Dormant" },
  declining_sessions: { bg: "bg-red-50", text: "text-red-700", label: "Declining" },
  streak: { bg: "bg-green-50", text: "text-green-700", label: "Streak" },
  suggestion: { bg: "bg-blue-50", text: "text-blue-700", label: "Tip" },
  merge_intents: { bg: "bg-purple-50", text: "text-purple-700", label: "Merge" },
};

export function InsightsTab() {
  const [insights, setInsights] = useState<InsightsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionStates, setActionStates] = useState<Record<number, "idle" | "pending" | "success" | "error">>({});

  useEffect(() => {
    fetchLatestInsights().then(({ data }) => {
      if (data) setInsights(data);
      setInitialLoading(false);
    });
  }, []);

  const handleAction = async (index: number, action: RecommendationAction) => {
    setActionStates((s) => ({ ...s, [index]: "pending" }));
    try {
      if (action.kind === "merge_intents") {
        const ok = await mergeIntents(action.sourceIntents, action.targetIntent);
        setActionStates((s) => ({ ...s, [index]: ok ? "success" : "error" }));
        if (ok) generate();
      }
    } catch {
      setActionStates((s) => ({ ...s, [index]: "error" }));
    }
  };

  const generate = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchInsights();
      setInsights(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate insights");
    }
    setLoading(false);
  };

  if (initialLoading) {
    return <p className="text-sm text-gray-400 text-center py-8">Loading...</p>;
  }

  if (loading) {
    return <p className="text-sm text-gray-400 text-center py-8">Generating insights...</p>;
  }

  if (!insights) {
    return (
      <div className="text-center py-8">
        <p className="text-sm text-gray-500 mb-3">Your ðŸ¤–-friend can look at your work patterns and suggest what to focus on next</p>
        <button
          onClick={generate}
          className="bg-gray-800 text-white px-4 py-2 rounded text-sm hover:bg-gray-700"
        >
          Ask ðŸ¤–-friend
        </button>
        {error && <p className="text-sm text-red-500 mt-2">{error}</p>}
      </div>
    );
  }

  const { recommendations, weeklyDigest } = insights;

  return (
    <div className="space-y-4">
      {recommendations.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">Recommendations</h4>
          <div className="space-y-2">
            {recommendations.map((rec, i) => {
              const style = typeStyles[rec.type];
              return (
                <div key={i} className={`${style.bg} rounded-lg p-3`}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-xs font-medium ${style.text} ${style.bg} px-1.5 py-0.5 rounded`}>
                      {style.label}
                    </span>
                    <span className="text-sm font-medium text-gray-800">{rec.title}</span>
                  </div>
                  <p className="text-xs text-gray-600">{rec.detail}</p>
                  {rec.action?.kind === "merge_intents" && (() => {
                    const state = actionStates[i] ?? "idle";
                    if (state === "success") return <p className="text-xs text-green-600 mt-1">Merged successfully</p>;
                    if (state === "error") return <p className="text-xs text-red-600 mt-1">Merge failed</p>;
                    return (
                      <button
                        disabled={state === "pending"}
                        onClick={() => handleAction(i, rec.action!)}
                        className="mt-1.5 text-xs bg-purple-600 text-white px-3 py-1 rounded hover:bg-purple-700 disabled:opacity-50"
                      >
                        {state === "pending" ? "Merging..." : `Merge into "${rec.action.targetIntent}"`}
                      </button>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">Weekly Digest</h4>
        <div className="grid grid-cols-2 gap-3 mb-3 text-center">
          <div className="bg-gray-50 rounded-lg p-2">
            <div className="text-lg font-semibold text-gray-800">{weeklyDigest.totalHoursWorked.toFixed(1)}h</div>
            <div className="text-xs text-gray-500">Work This Week</div>
          </div>
          <div className="bg-gray-50 rounded-lg p-2">
            <div className="text-lg font-semibold text-gray-800">{weeklyDigest.totalSessions}</div>
            <div className="text-xs text-gray-500">Sessions</div>
          </div>
        </div>

        {weeklyDigest.topIntents.length > 0 && (
          <div className="mb-3">
            <div className="text-xs text-gray-500 mb-1">Top intents</div>
            <div className="space-y-1">
              {weeklyDigest.topIntents.map((item, i) => (
                <div key={i} className="flex items-center justify-between text-sm">
                  <span className="text-gray-700">{item.intent}</span>
                  <span className="text-gray-500">{formatMinutes(item.totalMinutes)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {weeklyDigest.patterns.length > 0 && (
          <div>
            <div className="text-xs text-gray-500 mb-1">Patterns</div>
            <ul className="space-y-1">
              {weeklyDigest.patterns.map((pattern, i) => (
                <li key={i} className="text-xs text-gray-600 flex gap-1.5">
                  <span className="text-gray-400 shrink-0">&bull;</span>
                  {pattern}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="text-center pt-2 space-y-2">
        <button
          onClick={generate}
          className="text-xs text-gray-400 hover:text-gray-600"
        >
          Regenerate
        </button>
        <p className="text-[10px] text-gray-300">Powered by GreenPT, privacy-friendly</p>
      </div>
    </div>
  );
}


