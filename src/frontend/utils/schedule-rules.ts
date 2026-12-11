import type {AdaptivePreferences,Activity,ScheduleRule} from './adaptive-types.ts';
export type EditScope='occurrence'|'following'|'series';
export function preferencesOnDate(p:AdaptivePreferences,date:string):AdaptivePreferences {
 const rules=(p.rules??[]).filter(r=>r.from<=date&&(r.until===null||r.until>=date)).sort((a,b)=>Number(a.until===a.from)-Number(b.until===b.from)||a.revision-b.revision),values=new Map<string,Activity>();let sleep={...p.sleep};
 for(const rule of rules){rule.value&&values.set(rule.activity,rule.value);rule.sleep&&(sleep={...sleep,...rule.sleep});}
 return {...p,sleep,routines:p.routines.map(a=>values.get(a.id)??a),activities:p.activities.map(a=>values.get(a.id)??a)};
}
export function amendSchedule(p:AdaptivePreferences,rule:Omit<ScheduleRule,'id'|'revision'|'from'|'until'>,date:string,scope:EditScope):AdaptivePreferences {
 const revision=(p.revision??0)+1,from=scope==='series'?'1900-01-01':date,until=scope==='occurrence'?date:null;
 return {...p,revision,rules:[...(p.rules??[]),{...rule,id:`revision-${revision}`,revision,from,until}]};
}
export const attentionFor=(a:Activity):import('./adaptive-types.ts').ActivityAttention=>a.attention??{mode:a.enforcement==='none'?'none':a.enforcement==='notify'?'notify':'hybrid',minimum:0,postpone:true,maximum:30,style:'panel',lockEnabled:false};
export function visualActivities(events:import('./adaptive-types.ts').Occurrence[]) {return events.filter(e=>e.category!=='salah'&&e.activity!=='suhur');}
export function builtinStyle(p:AdaptivePreferences,date:string,id:string):Partial<Activity> {
 const value=(p.rules??[]).filter(r=>r.activity===id&&r.value!==undefined&&r.from<=date&&(r.until===null||r.until>=date)).sort((a,b)=>Number(b.until===b.from)-Number(a.until===a.from)||b.revision-a.revision)[0]?.value;
 return value?{notifications:value.notifications,enforcement:value.enforcement,...(value.attention?{attention:value.attention}:{}),...(value.color?{color:value.color}:{})}:{};
}
export function recordPreferenceDefaults(before:AdaptivePreferences,after:AdaptivePreferences,date:string):AdaptivePreferences {
 let next=after;
 for(const a of [...after.routines,...after.activities]){const old=[...before.routines,...before.activities].find(b=>b.id===a.id);old&&JSON.stringify(old)!==JSON.stringify(a)&&(next=amendSchedule(next,{activity:a.id,value:a},date,'series'));}
 const sleep=Object.fromEntries(Object.entries(after.sleep).filter(([key,value])=>JSON.stringify(value)!==JSON.stringify(before.sleep[key as keyof typeof before.sleep])));
 Object.keys(sleep).length>0&&(next=amendSchedule(next,{activity:'sleep',sleep},date,'series'));return next;
}
