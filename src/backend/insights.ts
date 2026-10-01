import type { InsightsResponse } from "../shared/types.ts";
import {
  getGlobalAggregate,
  getHistoryByIntent,
  getHistorySummary,
  getSessionTimeline,
} from "./database/queries.ts";

const INSIGHTS_JSON_SCHEMA = {
  name: "insights_response",
  strict: true,
  schema: {
    type: "object",
    properties: {
      recommendations: {
        type: "array",
        items: {
          type: "object",
          properties: {
            type: {
              type: "string",
              enum: [
                "dormant_intent",
                "declining_sessions",
                "streak",
                "suggestion",
                "merge_intents",
              ],
            },
            title: { type: "string" },
            detail: { type: "string" },
            intentName: {
              anyOf: [{ type: "null" }, { type: "string" }],
            },
            action: {
              anyOf: [
                { type: "null" },
                {
                  type: "object",
                  properties: {
                    kind: { type: "string", enum: ["merge_intents"] },
                    sourceIntents: {
                      type: "array",
                      items: { type: "string" },
                    },
                    targetIntent: { type: "string" },
                  },
                  required: ["kind", "sourceIntents", "targetIntent"],
                  additionalProperties: false,
                },
              ],
            },
          },
          required: ["type", "title", "detail", "intentName", "action"],
          additionalProperties: false,
        },
      },
      weeklyDigest: {
        type: "object",
        properties: {
          topIntents: {
            type: "array",
            items: {
              type: "object",
              properties: {
                intent: { type: "string" },
                totalMinutes: { type: "number" },
              },
              required: ["intent", "totalMinutes"],
              additionalProperties: false,
            },
          },
          totalHoursWorked: { type: "number" },
          totalSessions: { type: "number" },
          patterns: { type: "array", items: { type: "string" } },
        },
        required: [
          "topIntents",
          "totalHoursWorked",
          "totalSessions",
          "patterns",
        ],
        additionalProperties: false,
      },
    },
    required: ["recommendations", "weeklyDigest"],
    additionalProperties: false,
  },
};

const SYSTEM_PROMPT =
  `You are a friendly assistant embedded in thirdTimer, a work/break timer app. The user can ONLY do the following things in this app:

- Start and stop work sessions
- Take breaks (break time is earned proportionally to work time, controlled by a "break fraction" setting)
- Tag work sessions with intents (goals like "thesis writing", "code review", etc.)
- Review their history via summary, by-intent, and timeline views
- Adjust their break fraction

Given the user's session history data, produce structured insights:
- recommendations: 2-5 actionable observations about their work patterns. Use specific intent names, dates, and numbers. Types: "dormant_intent" (haven't worked on something recently), "declining_sessions" (sessions getting shorter or less frequent), "streak" (positive consistency), "suggestion" (general advice based on patterns).
- weeklyDigest: summary of the most recent week's activity.

IMPORTANT: Only suggest actions the user can take within thirdTimer using the features listed above. Do NOT recommend external tools, apps, browser extensions, or habits outside the app. Be specific and reference actual data. Keep each title/detail concise (1-2 sentences). Only include recommendations you have evidence for — do not fabricate patterns.

You can also suggest merging similar or duplicate intents. When you see intents that are essentially the same thing (e.g., different capitalization, with/without emoji, minor spelling differences), emit a recommendation with type "merge_intents". In the action field, set kind to "merge_intents", list ALL variant intents in sourceIntents (including the target), and pick the most-used or most descriptive existing intent name as targetIntent. The targetIntent MUST be one of the existing intent names. Only suggest merges when you are confident the intents refer to the same activity. For non-actionable recommendations, set action to null and intentName to null (or the relevant intent name if applicable).`;

export async function generateInsights(
  ownerTokens: string[],
): Promise<InsightsResponse> {
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY not configured");
  }

  const [intentSummaries, aggregate, weeklySummaries, timeline] = await Promise
    .all([
      getHistoryByIntent(ownerTokens),
      getGlobalAggregate(ownerTokens),
      getHistorySummary(ownerTokens, "weekly"),
      getSessionTimeline(ownerTokens, 50),
    ]);

  if (aggregate.totalSessions === 0) {
    return {
      recommendations: [],
      weeklyDigest: {
        topIntents: [],
        totalHoursWorked: 0,
        totalSessions: 0,
        patterns: [],
      },
      generatedAt: new Date().toISOString(),
    };
  }

  const today = new Date().toISOString().split("T")[0];
  const lines: string[] = [
    `Today is ${today}.`,
    `User stats: ${aggregate.totalSessions} sessions, ${
      (aggregate.totalWorkTime / 60).toFixed(1)
    }h total work, avg ${
      aggregate.avgSessionLength.toFixed(1)
    } min/session, tracking since ${aggregate.firstSessionDate ?? "unknown"}.`,
    "",
    "Intents (by last worked):",
  ];
  for (const s of intentSummaries) {
    lines.push(
      `- "${s.intent}": ${s.sessionCount} sessions, ${
        (s.totalWorkTime / 60).toFixed(1)
      }h total, avg ${
        s.avgSessionLength.toFixed(0)
      } min, last: ${s.lastWorked}, ${s.daysWorked} days active`,
    );
  }
  lines.push("", "Weekly summaries (recent):");
  for (const w of weeklySummaries.slice(0, 8)) {
    lines.push(
      `- ${w.period}: ${
        (w.totalWorkTime / 60).toFixed(1)
      }h work, ${w.sessionCount} sessions`,
    );
  }
  lines.push("", "Recent sessions (newest first):");
  for (const s of timeline.sessions.slice(0, 20)) {
    lines.push(
      `- ${s.startedAt}: ${s.workTime.toFixed(0)} min work, intent: ${
        s.intent ?? "(none)"
      }`,
    );
  }

  const userPrompt = lines.join("\n");

  const baseUrl = (Deno.env.get("OPENAI_BASE_URL") || "https://api.greenpt.ai")
    .replace(/\/$/, "");
  const response = await fetch(`${baseUrl}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "green-r-raw",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
      response_format: {
        type: "json_schema",
        json_schema: INSIGHTS_JSON_SCHEMA,
      },
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    console.error("OpenAI API error:", response.status, body);
    throw new Error("OpenAI API error");
  }

  const json = await response.json();
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("No content in OpenAI response");
  }

  const parsed = JSON.parse(content);
  return {
    ...parsed,
    generatedAt: new Date().toISOString(),
  } as InsightsResponse;
}
