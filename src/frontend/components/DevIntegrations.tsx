import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useMemo, useRef, useState } from "react";
import { GoogleConnection } from "./GoogleConnection.tsx";
import { NotionConnection } from "./NotionConnection.tsx";
import { AnalysisChat } from "./AnalysisChat.tsx";
import { AwayReasonsSettings } from "./AwayReasonsSettings.tsx";
import { SubtaskList } from "./SubtaskList.tsx";
import { analysisScenario } from "../utils/dev-analysis.ts";
import { analyzeData } from "../utils/data-analysis.ts";
import { renameSubtask } from "../utils/subtasks.ts";
import { reorderSubtasks } from "../utils/task-order.ts";
import type { GoogleIdentity, IntegrationProviders, NotionItem, NotionSchema } from "../utils/integrations.ts";

export function DevIntegrations({ requireAccess }: { requireAccess: () => void }) {
  const scenario = useMemo(() => analysisScenario("Strong improvement"), []);
  const ref = useRef(scenario.store), [, render] = useState(0);
  const [revision, setRevision] = useState(0);
  const read = () => { requireAccess(); return ref.current; };
  const persist = (store: typeof ref.current) => { requireAccess(); ref.current = store; render(value => value + 1); };
  const report = useMemo(() => analyzeData(scenario.store,"all",scenario.now), [scenario]);
  const providers = useMemo<IntegrationProviders>(() => {
    let identity: GoogleIdentity | null = null;
    const schema: NotionSchema = { databaseId: "synthetic-db", properties: [{ id:"title-id",name:"Synthetic title",type:"title" },{id:"due-id",name:"Synthetic due date",type:"date"},{id:"canvas-id",name:"Synthetic Canvas ID",type:"text"}] };
    return {
      google: { identity: async () => { requireAccess(); return identity; }, connect: async () => { requireAccess(); identity={subject:"synthetic-account",email:"synthetic@example.invalid",name:"Synthetic account"};return identity; }, disconnect: async () => { requireAccess(); identity=null; } },
      notion: { schema: async () => { requireAccess(); return schema; }, read: async (): Promise<NotionItem[]> => { requireAccess(); return [{pageId:"synthetic-page",editedAt:new Date(scenario.now).toISOString(),values:{"title-id":`Synthetic assignment ${revision}`,"due-id":"2026-10-20","canvas-id":"synthetic-canvas-1"}}]; }, disconnect: async () => { requireAccess(); } },
      analysis: { name:"Synthetic AI - Dev",explain:async snapshot=>{ requireAccess(); return {text:"Synthetic explanation; no external connection.",evidence:[snapshot.findings[0].id]}; } },
    };
  }, [requireAccess, revision, scenario.now]);
  const task = ref.current.tasks[0];
  // TODO: human review of Latin synthetic-fixture copy and specification-provided integration labels.
  return <section data-layout-id={layoutEditingBuild ? "dev-integration-dev-integrations-8e6468" : undefined} className="dev-integrations"><h3 data-layout-id={layoutEditingBuild ? "dev-integration-integrations-dev-32bebd" : undefined}>Integrations · Dev</h3><p data-layout-id={layoutEditingBuild ? "dev-integration-synthetic-data-o-332423" : undefined}>Synthetic data only; changes are not saved.</p>
    <GoogleConnection provider={providers.google} onBind={()=>requireAccess()}/>
    <NotionConnection provider={providers.notion} read={read} persist={persist}/>
    <button data-layout-id={layoutEditingBuild ? "dev-integration-change-assignmen-82b360" : undefined} type="button" onClick={()=>{requireAccess();setRevision(value=>value+1);}}>Change assignment</button>
    <AnalysisChat provider={providers.analysis} report={report}/>
    <AwayReasonsSettings read={read} persist={persist}/>
    <button data-layout-id={layoutEditingBuild ? "dev-integration-create-synthetic-31c1b0" : undefined} type="button" onClick={()=>persist({...read(),tasks:read().tasks.map((item,index)=>index===0?{...item,subtasks:[{id:"synthetic-a",title:"Part A",order:0,completed:false},{id:"synthetic-b",title:"Part B",order:1,completed:true}]}:item)})}>Create synthetic subtasks</button>
    <SubtaskList task={task} onRename={(id,title)=>persist(renameSubtask(read(),task.id,id,title,scenario.now))} onToggle={id=>persist({...read(),tasks:read().tasks.map(item=>item.id===task.id?{...item,subtasks:item.subtasks.map(child=>child.id===id?{...child,completed:!child.completed}:child)}:item)})} onOrder={ids=>persist(reorderSubtasks(read(),task.id,ids,scenario.now))}/>
  </section>;
}
