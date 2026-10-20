import { expect, test, vi } from "vitest";
import { analyzeData } from "../src/frontend/utils/data-analysis.ts";
import { analysisSnapshot, askAnalysis, googleIdentity, unconfiguredProviders } from "../src/frontend/utils/integrations.ts";
import { applyNotion, previewNotion, type NotionMapping } from "../src/frontend/utils/notion-sync.ts";
import { productivity, T0 } from "./fixtures.ts";
import type { NotionItem, NotionSchema } from "../src/frontend/utils/integrations.ts";
import { analysisScenario } from "../src/frontend/utils/dev-analysis.ts";

const schema: NotionSchema = { databaseId: "db", properties: [
  { id: "p1", name: "Arbitrary title", type: "title" }, { id: "p2", name: "Arbitrary deadline", type: "date" },
  { id: "p3", name: "Arbitrary Canvas ID", type: "text" }, { id: "p4", name: "Explicit minutes", type: "number" },
] };
const mapping: NotionMapping = { databaseId: "db", title: "p1", due: "p2", canvasId: "p3", estimate: null, course: null, completed: null, completedValue: "", category: "School" };
const item = (patch: Partial<NotionItem> = {}): NotionItem => ({ pageId: "page", editedAt: new Date(T0).toISOString(), values: { p1: "Assignment", p2: "2026-10-17", p3: "canvas-123", p4: 60 }, ...patch });

test("production has no configured integrations and Google identities cannot carry credentials", () => {
  expect(unconfiguredProviders).toEqual({ google: null, notion: null, analysis: null });
  expect(googleIdentity({ subject: "s", email: "dev@example.invalid", name: "Dev", token: "secret" } as any)).toEqual({ subject: "s", email: "dev@example.invalid", name: "Dev" });
});
test("AI receives a computed snapshot only after consent; evidence must refer to deterministic findings", async () => {
  const scenario = analysisScenario("Strong improvement");
  const report = analyzeData(scenario.store, "all", scenario.now);
  const explain = vi.fn(async () => ({ text: "Interpretatio", evidence: [report.findings[0].id] }));
  const provider = { name: "synthetic", explain }, signal = new AbortController().signal;
  await expect(askAnalysis(provider, report, "Quid?", false, signal)).rejects.toThrow();
  expect(explain).not.toHaveBeenCalled();
  await askAnalysis(provider, report, "Quid?", true, signal);
  expect(explain).toHaveBeenCalledWith(analysisSnapshot(report), "Quid?", signal);
  expect(analysisSnapshot(report)).not.toHaveProperty("tasks");
  await expect(askAnalysis({ ...provider, explain: async () => ({ text: "Unsupported", evidence: ["invented"] }) }, report, "Quid?", true, signal)).rejects.toThrow();
});
test("preview is pure and explicit property IDs create and update stable Canvas/Notion identity exactly once", () => {
  const store = productivity(), prior = structuredClone(store);
  const plan = previewNotion(store, [item()], mapping, schema, T0);
  expect(plan.rows[0].status).toBe("created"); expect(store).toEqual(prior);
  const created = applyNotion(store, plan), linked = created.tasks.at(-1)!;
  expect(linked.external).toMatchObject({ source: "canvas-via-notion", canvasAssignmentId: "canvas-123", notionPageId: "page" });
  expect(linked.estimateMinutes).toBeNull();
  expect(previewNotion(created, [item()], mapping, schema, T0 + 1).rows[0].status).toBe("unchanged");
  const changed = item({ pageId: "renamed-page", values: { ...item().values, p1: "Renamed assignment", p2: "2026-10-18" } });
  const updated = applyNotion(created, previewNotion(created, [changed], mapping, schema, T0 + 2));
  expect(updated.tasks).toHaveLength(created.tasks.length);
  expect(updated.tasks.at(-1)).toMatchObject({ id: linked.id, title: "Renamed assignment", dueDate: "2026-10-18" });
});
test("local edits create conflicts, default to skipped, and explicit local resolution preserves user-owned accounting", () => {
  let store = applyNotion(productivity(), previewNotion(productivity(), [item()], mapping, schema, T0));
  const linked = store.tasks.at(-1)!;
  linked.title = "Local title"; linked.estimateMinutes = 93; linked.actualFocusMinutes = 27;
  linked.subtasks = [{ id: "sub", title: "Local child", completed: true, order: 0 }];
  const remote = item({ values: { ...item().values, p1: "Remote title", p2: "2026-10-19" } });
  const plan = previewNotion(store, [remote], mapping, schema, T0 + 1);
  expect(plan.rows[0].status).toBe("conflict");
  expect(applyNotion(store, plan).tasks).toEqual(store.tasks);
  const resolved = applyNotion(store, plan, { page: "local" });
  expect(resolved.tasks.at(-1)).toMatchObject({ title: "Local title", estimateMinutes: 93, actualFocusMinutes: 27, subtasks: linked.subtasks, dueDate: "2026-10-19" });
  expect(applyNotion(store, { at: T0, rows: [] }).tasks).toEqual(store.tasks);
  store = { ...store, tasks: store.tasks.map(task => task.id === linked.id ? { ...task, title: "Changed after preview" } : task) };
  expect(() => applyNotion(store, plan)).toThrow();
});
test("unknown schema fields, invalid dates, repeated page/Canvas IDs and ambiguous existing links fail loudly", () => {
  expect(() => previewNotion(productivity(), [item()], { ...mapping, title: "guessed" }, schema, T0)).toThrow();
  expect(() => previewNotion(productivity(), [item(), item()], mapping, schema, T0)).toThrow();
  expect(() => previewNotion(productivity(), [item({ values: { ...item().values, p2: "not-a-date" } })], mapping, schema, T0)).toThrow();
});
