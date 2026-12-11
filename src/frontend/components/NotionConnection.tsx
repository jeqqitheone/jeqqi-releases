import {sameSettings} from "../utils/semantic-equality.ts";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useCallback, useEffect, useState } from "react";
import {useNotionSync} from "../hooks/useNotionSync.ts";
import { assertLocal } from "../utils/local-records.ts";
import { loadProductivity, saveProductivity, TASK_CATEGORIES, type ProductivityStore } from "../utils/productivity.ts";
import { applyNotion, mappingTypes, notionDefaults, previewNotion, validateMapping, type NotionMapping, type SyncPreview } from "../utils/notion-sync.ts";
import type { NotionProvider, NotionSchema } from "../utils/integrations.ts";
import { UnsavedNavigation } from "./UnsavedNavigation.tsx";

export function NotionConnection({ provider, heading=true, read = loadProductivity, persist = saveProductivity }: {
  provider: NotionProvider | null; heading?:boolean; read?: () => ProductivityStore; persist?: (store: ProductivityStore) => void;
}) {
  const [settings, setSettings] = useState(() => read().notion ?? notionDefaults());
  const [schema, setSchema] = useState<NotionSchema | null>(null), [mapping, setMapping] = useState<NotionMapping | null>(settings.mapping);
  const [preview, setPreview] = useState<SyncPreview | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(false);
  const [choices, setChoices] = useState<Record<string, "local" | "external" | "skip">>({});
  const [nextSync, setNextSync] = useState<number | null>(null);
  useNotionSync(provider,settings,next=>setSettings(next.notion!),read,persist);
  const save = (next: typeof settings) => { assertLocal(Number.isSafeInteger(next.intervalMinutes) && next.intervalMinutes >= 5 && next.intervalMinutes <= 1440); persist({ ...read(), notion: next }); setSettings(next); };
  const loadSchema = async () => {
    assertLocal(provider !== null); setBusy(true); setError(false);
    try {
      const value = await provider.schema(); setSchema(value);
      setMapping(settings.mapping?.databaseId===value.databaseId?settings.mapping:{ databaseId: value.databaseId, title: "", due: null, course: null, completed: null, completedValue: "", estimate: null, canvasId: null, category: "School" });
    } catch { setError(true); }
    finally { setBusy(false); }
  };
  const refresh = useCallback(async () => {
    assertLocal(provider !== null && settings.mapping !== null); setBusy(true); setError(false);
    try {
      const currentSchema = await provider.schema(), records = await provider.read(), store = read();
      const plan = previewNotion(store, records, settings.mapping, currentSchema, Date.now());
      setPreview(plan);
      setChoices({});
    } catch { setError(true); }
    finally { setBusy(false); }
  }, [provider, settings.mapping, read, persist]);
  useEffect(() => {
    const enabled = settings.auto && settings.mapping !== null && provider !== null;
    setNextSync(enabled ? Date.now() + settings.intervalMinutes * 60000 : null);

  }, [settings.auto, settings.intervalMinutes, settings.mapping, settings.lastSyncAt, provider]);
  // TODO: human review of specification labels and Latin mapping, conflict and error copy.
  return <section className="notion-connection" data-layout-id={layoutEditingBuild ? "notion-connecti-notion-connectio-e20f66" : undefined}>{heading&&<h3 data-layout-id={layoutEditingBuild ? "notion-connecti-notion-bed658" : undefined}>Notion</h3>}
    <UnsavedNavigation dirty={schema!==null&&mapping!==null&&!sameSettings(mapping,settings.mapping)} onSave={()=>{assertLocal(mapping!==null&&schema!==null);validateMapping(mapping,schema);save({...settings,mapping,watermark:undefined});setPreview(null);}} onDiscard={()=>setMapping(settings.mapping)}/>
    <button type="button" disabled={provider === null || busy} onClick={() => void loadSchema()} data-layout-id={layoutEditingBuild ? "notion-connecti-connect-171c29" : undefined}>Connect</button>
    <button type="button" disabled={provider === null || busy} onClick={() => {
      assertLocal(provider !== null); setBusy(true);
      void provider.disconnect().then(() => { setSchema(null); setMapping(null); setPreview(null); save({ ...settings, mapping: null, auto: false }); }).catch(() => setError(true)).finally(() => setBusy(false));
    }} data-layout-id={layoutEditingBuild ? "notion-connecti-disconnect-d21fe1" : undefined}>Disconnect</button>
    {provider === null && <p data-layout-id={layoutEditingBuild ? "notion-connecti-notion-is-not-co-43c320" : undefined}>Notion is not configured. Connect an assignment database and map its properties to import Canvas assignments via Notion.</p>}
    {schema && mapping && <form data-layout-id={layoutEditingBuild ? "notion-connecti-form-de5003" : undefined} onSubmit={event => { event.preventDefault(); validateMapping(mapping, schema); save({ ...settings, mapping,watermark:undefined }); setPreview(null); }}>
      <p data-layout-id={layoutEditingBuild ? "notion-connecti-p-2e9be6" : undefined}>{schema.databaseId}</p>
      {Object.entries(mappingTypes).map(([field, allowed]) => <label key={field} data-layout-context={layoutEditingBuild ? field : undefined} data-layout-id={layoutEditingBuild ? "notion-connecti-label-5f3304" : undefined}>{({ title: "Title", due: "Due date", course: "Course", completed: "Status", estimate: "Estimated minutes", canvasId: "Canvas assignment ID",canvasUrl:"Assignment URL",notes:"Notes",priority:"Priority",categoryProperty:"Category" } as Record<string,string>)[field]}
        <select aria-label={`Notion ${field}`} required={field === "title"} value={mapping[field as keyof typeof mappingTypes] ?? ""} onChange={event => setMapping({ ...mapping, [field]: event.currentTarget.value || (field === "title" ? "" : null) })} data-layout-id={layoutEditingBuild ? "notion-connecti-select-5cc293" : undefined}>
          <option value="">—</option>{schema.properties.filter(property => allowed.includes(property.type)).map(property => <option key={property.id} value={property.id}>{property.name}</option>)}
        </select></label>)}
      {schema.properties.find(p=>p.id===mapping.categoryProperty)?.options?.map(option=><label data-layout-id={layoutEditingBuild ? "notionconnection-label-5ab5b62d" : undefined} key={option}>{option}<select data-layout-id={layoutEditingBuild ? "notionconnection-select-b7440129" : undefined} required value={mapping.categoryValues?.[option]??""} onChange={event=>setMapping({...mapping,categoryValues:{...mapping.categoryValues,[option]:event.currentTarget.value as NotionMapping["category"]}})}><option value="">?</option>{TASK_CATEGORIES.map(category=><option key={category}>{category}</option>)}</select></label>)}
      <label data-layout-id={layoutEditingBuild ? "notion-connecti-category-bb0979" : undefined}>Category<select aria-label="Notion category" value={mapping.category} onChange={event => setMapping({ ...mapping, category: event.currentTarget.value as NotionMapping["category"] })} data-layout-id={layoutEditingBuild ? "notion-connecti-notion-category-bd86a9" : undefined}>{TASK_CATEGORIES.map(category => <option key={category}>{category}</option>)}</select></label>
      <label data-layout-id={layoutEditingBuild ? "notion-connecti-completed-status-14dc56" : undefined}>Completed status value<input value={mapping.completedValue} onChange={event => setMapping({ ...mapping, completedValue: event.currentTarget.value })}  data-layout-id={layoutEditingBuild ? "notion-connecti-input-0e7236" : undefined}/></label>
      <button type="submit" disabled={mapping.title === ""} data-layout-id={layoutEditingBuild ? "notion-connecti-save-74f92f" : undefined}>Save</button>
    </form>}
    <div className="integration-actions" data-layout-id={layoutEditingBuild ? "notion-connecti-integration-acti-a94023" : undefined}><button type="button" disabled={provider === null || settings.mapping === null || busy} onClick={() => void refresh()} data-layout-id={layoutEditingBuild ? "notion-connecti-preview-sync-e2ea54" : undefined}>Preview sync</button>
      <button type="button" disabled={preview === null || busy} onClick={() => { assertLocal(preview !== null); const next = applyNotion(read(), preview, choices); persist(next); setSettings(next.notion!); setPreview(null); }} data-layout-id={layoutEditingBuild ? "notion-connecti-sync-now-af9eef" : undefined}>Sync now</button></div>
    <label data-layout-id={layoutEditingBuild ? "notion-connecti-auto-sync-ebeee1" : undefined}><input type="checkbox" disabled={provider === null || settings.mapping === null || settings.lastSyncAt===null} checked={settings.auto} onChange={event => save({ ...settings, auto: event.currentTarget.checked })}  data-layout-id={layoutEditingBuild ? "notion-connecti-input-4439cf" : undefined}/>Auto-sync</label>
    <label data-layout-id={layoutEditingBuild ? "notion-connecti-sync-interval-mi-c0c06f" : undefined}>Sync interval (minutes)<select value={settings.intervalMinutes} onChange={event => save({ ...settings, intervalMinutes: Number(event.currentTarget.value) })} data-layout-id={layoutEditingBuild ? "notion-connecti-select-06dc8c" : undefined}>{[5,15,30,60,120,1440].map(minutes=><option key={minutes} value={minutes}>{minutes}</option>)}</select></label>
    <p data-layout-id={layoutEditingBuild ? "notion-connecti-last-sync-93bb0c" : undefined}>Last sync: {settings.lastSyncAt === null ? "—" : new Date(settings.lastSyncAt).toLocaleString()}</p><p data-layout-id={layoutEditingBuild ? "notion-connecti-next-sync-4c9e74" : undefined}>Next sync: {nextSync === null ? "—" : new Date(nextSync).toLocaleString()}</p>
    <pre data-layout-id={layoutEditingBuild ? "notion-connecti-pre-c90448" : undefined}>{settings.lastStatus}</pre>
    {preview && <div className="sync-preview" data-layout-id={layoutEditingBuild ? "notion-connecti-sync-preview-61965f" : undefined}>{preview.rows.map(row => <div key={row.pageId} data-layout-id={layoutEditingBuild ? "notion-connecti-05cc33" : undefined}><strong data-layout-id={layoutEditingBuild ? "notion-connecti-strong-01b017" : undefined}>{row.fields.title}</strong> · {row.status}{row.status === "conflict" && <select aria-label={`Conflict ${row.pageId}`} value={choices[row.pageId] ?? "skip"} onChange={event => setChoices({ ...choices, [row.pageId]: event.currentTarget.value as "local" | "external" | "skip" })} data-layout-id={layoutEditingBuild ? "notion-connecti-select-627a25" : undefined}><option value="skip">skipped</option><option value="local">Keep local changes</option><option value="external">Use Notion changes</option></select>}</div>)}</div>}
    {error && <p role="alert" data-layout-id={layoutEditingBuild ? "notion-connecti-sync-failed-chec-9bb8fb" : undefined}>Sync failed. Check the database schema and connection configuration.</p>}
  </section>;
}
