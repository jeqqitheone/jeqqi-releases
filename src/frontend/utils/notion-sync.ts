import {reviseEstimate} from './task-estimates.ts';
import {actualFocusMinutes} from './productivity.ts';
import type { TaskCategory, TaskRecord } from "../../shared/types.ts";
import { createTask, TASK_CATEGORIES, type ProductivityStore } from "./productivity.ts";
import { assertLocal } from "./local-records.ts";
import type { NotionItem, NotionSchema, PropertyType } from "./integrations.ts";
import {canvasUrlIdentity} from "./canvas-records.ts";

// Mapping uses schema property IDs, never guessed labels or assignment title matching.
export interface NotionMapping {
  databaseId: string; title: string; due: string | null; course: string | null;
  completed: string | null; completedValue: string; estimate: string | null; canvasId: string | null; category: TaskCategory;
  canvasUrl?:string|null;notes?:string|null;priority?:string|null;categoryProperty?:string|null;categoryValues?:Record<string,TaskCategory>;
}
export interface ExternalFields { title: string; dueDate: string | null; dueTime: string | null; category: TaskCategory; estimateMinutes?: number | null; notes?:string|null;priority?:string|null }
export interface ExternalTask {
  archived?:boolean; source: "notion" | "canvas-via-notion"; externalId: string; notionPageId: string;
  databaseId: string; canvasAssignmentId: string | null; lastSyncedAt: number;
  course: string | null; completed: boolean | null; baseline: ExternalFields;
  canvasIdentity?:string|null;
}
export interface NotionSettings {
  mapping: NotionMapping | null; auto: boolean; intervalMinutes: number;
  lastSyncAt: number | null; lastStatus: string | null;
  watermark?:string;
}
export const notionDefaults = (): NotionSettings => ({ mapping: null, auto: false, intervalMinutes: 15, lastSyncAt: null, lastStatus: null });
const types: Record<keyof Pick<NotionMapping, "title" | "due" | "course" | "completed" | "estimate" | "canvasId" | "canvasUrl" | "notes" | "priority" | "categoryProperty">, PropertyType[]> = {
  title: ["title"], due: ["date"], course: ["select", "text", "relation"], completed: ["checkbox", "status", "select"], estimate: ["number"], canvasId: ["number", "text"],canvasUrl:["url","text"],notes:["text"],priority:["select","status","text","number"],categoryProperty:["select"],
};
export const mappingTypes = types;
export function validateMapping(mapping: NotionMapping, schema: NotionSchema): void {
  assertLocal(mapping.databaseId === schema.databaseId && TASK_CATEGORIES.includes(mapping.category));
  assertLocal(typeof mapping.title === "string" && mapping.title.length > 0 && typeof mapping.completedValue === "string");
  assertLocal(mapping.categoryValues===undefined||mapping.categoryValues!==null&&typeof mapping.categoryValues==="object"&&Object.values(mapping.categoryValues).every(category=>TASK_CATEGORIES.includes(category)));
  assertLocal(mapping.completed===null||schema.properties.find(property=>property.id===mapping.completed)?.type==="checkbox"||mapping.completedValue.trim().length>0);
  Object.entries(types).forEach(([key, allowed]) => {
    const id = mapping[key as keyof typeof types];
    assertLocal(id === null || id===undefined || schema.properties.some(property => property.id === id && allowed.includes(property.type)));
  });
}
function mapped(item: NotionItem, mapping: NotionMapping): { fields: ExternalFields; course: string | null; completed: boolean | null; canvasId: string | null; canvasIdentity:string|null } {
  const value = (id: string | null | undefined) => id == null ? null : item.values[id];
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
  const categoryValue=value(mapping.categoryProperty),category=mapping.categoryProperty==null?mapping.category:mapping.categoryValues?.[String(categoryValue)];assertLocal(category!==undefined&&TASK_CATEGORIES.includes(category));
  const notes=value(mapping.notes),priority=value(mapping.priority),url=value(mapping.canvasUrl);assertLocal(notes===null||typeof notes==="string");assertLocal(priority===null||typeof priority==="string"||typeof priority==="number");assertLocal(url===null||typeof url==="string");
  const fields: ExternalFields = { title, dueDate: due === null ? null : due.slice(0, 10), dueTime: due !== null && due.includes("T") ? due.slice(11, 16) : null, category,
    ...(mapping.estimate === null ? {} : { estimateMinutes: estimate }),...(mapping.notes==null?{}:{notes}),...(mapping.priority==null?{}:{priority:priority===null?null:String(priority)}) };
  return { fields, course, completed: completed === null ? null : completed === true || completed === mapping.completedValue, canvasId: canvasId === null ? null : String(canvasId),canvasIdentity:url===null?null:canvasUrlIdentity(url) };
}
export type SyncStatus = "created" | "updated" | "unchanged" | "conflict" | "skipped" | "archived";
export interface SyncRow {
  pageId: string; taskId: string | null; status: SyncStatus; fields: ExternalFields; external: ExternalTask;
  conflicts: Array<keyof ExternalFields>; before: string | null;
  canvasDueConflict?:{canvas:string|null;notion:string|null};
}
export interface SyncPreview { at: number; rows: SyncRow[];watermark?:string }
const ownFields = (task: TaskRecord, fields: ExternalFields) => Object.fromEntries(Object.keys(fields).map(key => [key, task[key as keyof ExternalFields]]));
const signature = (task: TaskRecord, fields: ExternalFields) => JSON.stringify({ fields: ownFields(task, fields), external: task.external });

export function previewNotion(store: ProductivityStore, items: NotionItem[], mapping: NotionMapping, schema: NotionSchema, at: number): SyncPreview {
  validateMapping(mapping, schema); assertLocal(Number.isFinite(at));
  const rows = items.map(item => {
    assertLocal(item.archived===undefined||typeof item.archived==="boolean");
    const { fields:sourceFields, course, completed, canvasId,canvasIdentity } = mapped(item, mapping);
    const matches = store.tasks.filter(task => task.external?.notionPageId === item.pageId || canvasIdentity===null&&canvasId !== null && task.external?.canvasAssignmentId === canvasId && task.external.databaseId===mapping.databaseId || canvasIdentity!==null&&task.canvas?.identity===canvasIdentity);
    assertLocal(matches.length <= 1);
    const task = matches[0];
    const fields={...sourceFields,...(task?.canvas===undefined?{}:{dueDate:task.canvas.baseline.dueDate,dueTime:task.canvas.baseline.dueTime})};
    const external: ExternalTask = { archived:item.archived??false, source: canvasId === null ? "notion" : "canvas-via-notion", externalId: canvasIdentity!==null?`${mapping.databaseId}:${canvasIdentity}`:canvasId===null?item.pageId:`${mapping.databaseId}:${canvasId}`,
      notionPageId: item.pageId, databaseId: mapping.databaseId, canvasAssignmentId: canvasId, lastSyncedAt: at, course, completed, baseline: fields,...(canvasIdentity===null?{}:{canvasIdentity}) };
    const keys = Object.keys(fields) as Array<keyof ExternalFields>;
    const conflicts = task === undefined ? [] : keys.filter(key => task[key] !== (task.external?.baseline??ownFields(task,fields))[key] && task[key] !== fields[key]);
    const changed = task !== undefined && (keys.some(key => task[key] !== fields[key]) || task.external?.course !== course || task.external?.completed !== completed || task.external?.notionPageId !== item.pageId || (task.external?.archived??false)!==(item.archived??false));
    const status: SyncStatus = item.archived===true ? "archived" : task === undefined ? "created" : conflicts.length > 0 ? "conflict" : changed ? "updated" : "unchanged";
    return { pageId: item.pageId, taskId: task?.id ?? null, status, fields, external, conflicts, before: task === undefined ? null : signature(task, fields),...(task?.canvas!==undefined&&(sourceFields.dueDate!==fields.dueDate||sourceFields.dueTime!==fields.dueTime)?{canvasDueConflict:{canvas:fields.dueDate,notion:sourceFields.dueDate}}:{}) };
  });
  assertLocal(new Set(rows.map(row => row.external.externalId)).size === rows.length && new Set(rows.map(row => row.pageId)).size === rows.length);
  return { at, rows,...(items.length===0?{}:{watermark:items.reduce((latest,item)=>Date.parse(item.editedAt)>Date.parse(latest)?item.editedAt:latest,items[0].editedAt)}) };
}
export function applyNotion(store: ProductivityStore, preview: SyncPreview, resolutions: Record<string, "local" | "external" | "skip"> = {}): ProductivityStore {
  let tasks = [...store.tasks];
  preview.rows.forEach(row => {
    const choice = resolutions[row.pageId] ?? (row.status === "conflict" ? "skip" : "external");
    const task = tasks.find(task => task.id === row.taskId);
    assertLocal(row.taskId === null ? !tasks.some(task => task.external?.externalId === row.external.externalId || task.external?.notionPageId === row.pageId) : task !== undefined && signature(task, row.fields) === row.before);
    const patch = row.status==="archived"?{}:Object.fromEntries(Object.entries(row.fields).filter(([key]) => choice !== "local" || !row.conflicts.includes(key as keyof ExternalFields)));
    choice !== "skip" && !(row.status==="archived"&&task===undefined) && (tasks = task === undefined
      ? [...tasks, { ...createTask(row.fields.title, row.fields.category, row.fields.estimateMinutes ?? null), ...patch, external: row.external, manualOrder: Math.max(-1, ...tasks.map((task,index) => task.manualOrder ?? index)) + 1 }]
      : tasks.map(item => {const updated=Object.hasOwn(patch,'estimateMinutes')?reviseEstimate({...store,tasks},item.id,patch.estimateMinutes===null?null:Math.max(0,Number(patch.estimateMinutes)-actualFocusMinutes(store,item.id,preview.at)),preview.at).tasks.find(t=>t.id===item.id)!:item;return item.id===task.id?{...updated,...Object.fromEntries(Object.entries(patch).filter(([key])=>key!=='estimateMinutes')),external:row.external}:item;}));
  });
  return { ...store, tasks, notion: { ...(store.notion ?? notionDefaults()), lastSyncAt: preview.at,
    ...(preview.watermark===undefined||preview.rows.some(row=>(resolutions[row.pageId]??(row.status==="conflict"?"skip":"external"))==="skip")?{}:{watermark:preview.watermark}),
    lastStatus: preview.rows.map(row => `${row.pageId}: ${row.status}${row.status === "conflict" && (resolutions[row.pageId] ?? "skip") === "skip" ? " (skipped)" : ""}`).join("\n") } };
}

export function validateNotionState(store: Pick<ProductivityStore, "notion" | "tasks">): void {
  const settings = store.notion;
  assertLocal(settings === undefined || settings !== null && typeof settings === "object");
  assertLocal(settings === undefined || typeof settings.auto === "boolean" && Number.isSafeInteger(settings.intervalMinutes) && settings.intervalMinutes >= 5 && settings.intervalMinutes <= 1440 && (settings.lastSyncAt === null || Number.isFinite(settings.lastSyncAt)) && (settings.lastStatus === null || typeof settings.lastStatus === "string"));
  assertLocal(settings?.watermark===undefined||typeof settings.watermark==="string"&&Number.isFinite(Date.parse(settings.watermark)));
  const mapping = settings?.mapping;
  assertLocal(mapping === undefined || mapping === null || typeof mapping === "object" && typeof mapping.databaseId === "string" && typeof mapping.title === "string" && mapping.title.length > 0 && TASK_CATEGORIES.includes(mapping.category) && typeof mapping.completedValue === "string" && [mapping.due,mapping.course,mapping.completed,mapping.estimate,mapping.canvasId].every(id => id === null || typeof id === "string" && id.length > 0));
  assertLocal(mapping==null||[mapping.canvasUrl,mapping.notes,mapping.priority,mapping.categoryProperty].every(id=>id===undefined||id===null||typeof id==="string"&&id.length>0));
  assertLocal(mapping==null||mapping.categoryValues===undefined||mapping.categoryValues!==null&&typeof mapping.categoryValues==="object"&&Object.values(mapping.categoryValues).every(category=>TASK_CATEGORIES.includes(category)));
  store.tasks.forEach(task => {
    const external = task.external;
    assertLocal(external?.archived===undefined||typeof external.archived==="boolean");
    assertLocal(external?.canvasIdentity===undefined||external.canvasIdentity===null||canvasUrlIdentity(external.canvasIdentity)===external.canvasIdentity);
    assertLocal(external===undefined||[external.baseline.notes,external.baseline.priority].every(v=>v===undefined||v===null||typeof v==="string"));
    assertLocal(external === undefined || external !== null && typeof external === "object" && ["notion","canvas-via-notion"].includes(external.source));
    assertLocal(external === undefined || [external.externalId,external.notionPageId,external.databaseId].every(id => typeof id === "string" && id.length > 0) && Number.isFinite(external.lastSyncedAt) && (external.canvasAssignmentId === null || typeof external.canvasAssignmentId === "string") && (external.course === null || typeof external.course === "string") && (external.completed === null || typeof external.completed === "boolean") && external.baseline !== null && typeof external.baseline === "object" && typeof external.baseline.title === "string");
  });
  const linked = store.tasks.flatMap(task => task.external === undefined ? [] : [task.external.externalId]);
  assertLocal(new Set(linked).size === linked.length);
}
