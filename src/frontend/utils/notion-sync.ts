import type { TaskCategory, TaskRecord } from "../../shared/types.ts";
import { createTask, TASK_CATEGORIES, type ProductivityStore } from "./productivity.ts";
import { assertLocal } from "./local-records.ts";
import type { NotionItem, NotionSchema, PropertyType } from "./integrations.ts";

// Mapping uses schema property IDs, never guessed labels or assignment title matching.
export interface NotionMapping {
  databaseId: string; title: string; due: string | null; course: string | null;
  completed: string | null; completedValue: string; estimate: string | null; canvasId: string | null; category: TaskCategory;
}
export interface ExternalFields { title: string; dueDate: string | null; dueTime: string | null; category: TaskCategory; estimateMinutes?: number | null }
export interface ExternalTask {
  source: "notion" | "canvas-via-notion"; externalId: string; notionPageId: string;
  databaseId: string; canvasAssignmentId: string | null; lastSyncedAt: number;
  course: string | null; completed: boolean | null; baseline: ExternalFields;
}
export interface NotionSettings {
  mapping: NotionMapping | null; auto: boolean; intervalMinutes: number;
  lastSyncAt: number | null; lastStatus: string | null;
}
export const notionDefaults = (): NotionSettings => ({ mapping: null, auto: false, intervalMinutes: 15, lastSyncAt: null, lastStatus: null });
const types: Record<keyof Pick<NotionMapping, "title" | "due" | "course" | "completed" | "estimate" | "canvasId">, PropertyType[]> = {
  title: ["title"], due: ["date"], course: ["select", "text"], completed: ["checkbox", "status", "select"], estimate: ["number"], canvasId: ["number", "text"],
};
export const mappingTypes = types;
export function validateMapping(mapping: NotionMapping, schema: NotionSchema): void {
  assertLocal(mapping.databaseId === schema.databaseId && TASK_CATEGORIES.includes(mapping.category));
  assertLocal(typeof mapping.title === "string" && mapping.title.length > 0 && typeof mapping.completedValue === "string");
  assertLocal(mapping.completed===null||schema.properties.find(property=>property.id===mapping.completed)?.type==="checkbox"||mapping.completedValue.trim().length>0);
  Object.entries(types).forEach(([key, allowed]) => {
    const id = mapping[key as keyof typeof types];
    assertLocal(id === null || schema.properties.some(property => property.id === id && allowed.includes(property.type)));
  });
}
function mapped(item: NotionItem, mapping: NotionMapping): { fields: ExternalFields; course: string | null; completed: boolean | null; canvasId: string | null } {
  const value = (id: string | null) => id === null ? null : item.values[id];
  const title = value(mapping.title), due = value(mapping.due), course = value(mapping.course), completed = value(mapping.completed), estimate = value(mapping.estimate), canvasId = value(mapping.canvasId);
  assertLocal(typeof item.pageId === "string" && item.pageId.length > 0 && Number.isFinite(Date.parse(item.editedAt)));
  assertLocal(typeof title === "string" && title.trim().length > 0 && title.length <= 500);
  assertLocal(due === null || typeof due === "string" && /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(due) && Number.isFinite(Date.parse(due)));
  assertLocal(due === null || new Date(`${due.slice(0,10)}T00:00:00Z`).toISOString().slice(0,10) === due.slice(0,10));
  assertLocal(course === null || typeof course === "string");
  assertLocal(completed === null || typeof completed === "boolean" || typeof completed === "string");
  assertLocal(estimate === null || typeof estimate === "number" && Number.isFinite(estimate) && estimate >= 0);
  assertLocal(canvasId === null || typeof canvasId === "string" && canvasId.length > 0 || typeof canvasId === "number" && Number.isSafeInteger(canvasId) && canvasId >= 0);
  // Preserve the civil deadline from the mapped date; timezone conversion belongs to the provider adapter.
  const fields: ExternalFields = { title, dueDate: due === null ? null : due.slice(0, 10), dueTime: due !== null && due.includes("T") ? due.slice(11, 16) : null, category: mapping.category,
    ...(mapping.estimate === null ? {} : { estimateMinutes: estimate }) };
  return { fields, course, completed: completed === null ? null : completed === true || completed === mapping.completedValue, canvasId: canvasId === null ? null : String(canvasId) };
}
export type SyncStatus = "created" | "updated" | "unchanged" | "conflict" | "skipped";
export interface SyncRow {
  pageId: string; taskId: string | null; status: SyncStatus; fields: ExternalFields; external: ExternalTask;
  conflicts: Array<keyof ExternalFields>; before: string | null;
}
export interface SyncPreview { at: number; rows: SyncRow[] }
const ownFields = (task: TaskRecord, fields: ExternalFields) => Object.fromEntries(Object.keys(fields).map(key => [key, task[key as keyof ExternalFields]]));
const signature = (task: TaskRecord, fields: ExternalFields) => JSON.stringify({ fields: ownFields(task, fields), external: task.external });

export function previewNotion(store: ProductivityStore, items: NotionItem[], mapping: NotionMapping, schema: NotionSchema, at: number): SyncPreview {
  validateMapping(mapping, schema); assertLocal(Number.isFinite(at));
  const rows = items.map(item => {
    const { fields, course, completed, canvasId } = mapped(item, mapping);
    const matches = store.tasks.filter(task => task.external?.notionPageId === item.pageId || canvasId !== null && task.external?.canvasAssignmentId === canvasId && task.external.databaseId===mapping.databaseId);
    assertLocal(matches.length <= 1);
    const task = matches[0];
    const external: ExternalTask = { source: canvasId === null ? "notion" : "canvas-via-notion", externalId: canvasId===null?item.pageId:`${mapping.databaseId}:${canvasId}`,
      notionPageId: item.pageId, databaseId: mapping.databaseId, canvasAssignmentId: canvasId, lastSyncedAt: at, course, completed, baseline: fields };
    const keys = Object.keys(fields) as Array<keyof ExternalFields>;
    const conflicts = task === undefined ? [] : keys.filter(key => task[key] !== task.external!.baseline[key] && task[key] !== fields[key]);
    const changed = task !== undefined && (keys.some(key => task[key] !== fields[key]) || task.external?.course !== course || task.external?.completed !== completed || task.external?.notionPageId !== item.pageId);
    const status: SyncStatus = task === undefined ? "created" : conflicts.length > 0 ? "conflict" : changed ? "updated" : "unchanged";
    return { pageId: item.pageId, taskId: task?.id ?? null, status, fields, external, conflicts, before: task === undefined ? null : signature(task, fields) };
  });
  assertLocal(new Set(rows.map(row => row.external.externalId)).size === rows.length && new Set(rows.map(row => row.pageId)).size === rows.length);
  return { at, rows };
}
export function applyNotion(store: ProductivityStore, preview: SyncPreview, resolutions: Record<string, "local" | "external" | "skip"> = {}): ProductivityStore {
  let tasks = [...store.tasks];
  preview.rows.forEach(row => {
    const choice = resolutions[row.pageId] ?? (row.status === "conflict" ? "skip" : "external");
    const task = tasks.find(task => task.id === row.taskId);
    assertLocal(row.taskId === null ? !tasks.some(task => task.external?.externalId === row.external.externalId || task.external?.notionPageId === row.pageId) : task !== undefined && signature(task, row.fields) === row.before);
    const patch = Object.fromEntries(Object.entries(row.fields).filter(([key]) => choice !== "local" || !row.conflicts.includes(key as keyof ExternalFields)));
    choice !== "skip" && (tasks = task === undefined
      ? [...tasks, { ...createTask(row.fields.title, row.fields.category, row.fields.estimateMinutes ?? null), ...patch, external: row.external, manualOrder: Math.max(-1, ...tasks.map((task,index) => task.manualOrder ?? index)) + 1 }]
      : tasks.map(item => item.id === task.id ? { ...item, ...patch, external: row.external } : item));
  });
  return { ...store, tasks, notion: { ...(store.notion ?? notionDefaults()), lastSyncAt: preview.at,
    lastStatus: preview.rows.map(row => `${row.pageId}: ${row.status}${row.status === "conflict" && (resolutions[row.pageId] ?? "skip") === "skip" ? " (skipped)" : ""}`).join("\n") } };
}

export function validateNotionState(store: Pick<ProductivityStore, "notion" | "tasks">): void {
  const settings = store.notion;
  assertLocal(settings === undefined || settings !== null && typeof settings === "object");
  assertLocal(settings === undefined || typeof settings.auto === "boolean" && Number.isSafeInteger(settings.intervalMinutes) && settings.intervalMinutes >= 5 && settings.intervalMinutes <= 1440 && (settings.lastSyncAt === null || Number.isFinite(settings.lastSyncAt)) && (settings.lastStatus === null || typeof settings.lastStatus === "string"));
  const mapping = settings?.mapping;
  assertLocal(mapping === undefined || mapping === null || typeof mapping === "object" && typeof mapping.databaseId === "string" && typeof mapping.title === "string" && mapping.title.length > 0 && TASK_CATEGORIES.includes(mapping.category) && typeof mapping.completedValue === "string" && [mapping.due,mapping.course,mapping.completed,mapping.estimate,mapping.canvasId].every(id => id === null || typeof id === "string" && id.length > 0));
  store.tasks.forEach(task => {
    const external = task.external;
    assertLocal(external === undefined || external !== null && typeof external === "object" && ["notion","canvas-via-notion"].includes(external.source));
    assertLocal(external === undefined || [external.externalId,external.notionPageId,external.databaseId].every(id => typeof id === "string" && id.length > 0) && Number.isFinite(external.lastSyncedAt) && (external.canvasAssignmentId === null || typeof external.canvasAssignmentId === "string") && (external.course === null || typeof external.course === "string") && (external.completed === null || typeof external.completed === "boolean") && external.baseline !== null && typeof external.baseline === "object" && typeof external.baseline.title === "string");
  });
  const linked = store.tasks.flatMap(task => task.external === undefined ? [] : [task.external.externalId]);
  assertLocal(new Set(linked).size === linked.length);
}
