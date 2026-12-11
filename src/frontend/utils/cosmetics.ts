import {ACHIEVEMENTS} from './achievement-catalog.ts';
import {assertLocal,STORAGE_KEY} from './local-records.ts';
import type {Personalization} from './personalization.ts';
import {ACCENTS,TIMERS,FRAMES,TOAST_STYLES,CELEBRATIONS,NOTIFICATION_SOUNDS,type Accent,type TimerDecoration,type BadgeFrame,type ToastStyle,type CelebrationStyle,type NotificationSound} from './cosmetic-catalog.ts';

export const COSMETIC_FEATURES=[
 {id:'accents',name:'Accent presets',threshold:10,achievement:null},
 {id:'themes',name:'Additional themes',threshold:25,achievement:null},
 {id:'timer',name:'Timer decorations',threshold:40,achievement:null},
 {id:'toasts',name:'Custom toast appearance',threshold:60,achievement:null},
 {id:'frames',name:'Badge frames',threshold:80,achievement:null},
 {id:'colors',name:'Custom theme colors',threshold:100,achievement:null},
 {id:'sounds',name:'Additional notification sounds',threshold:125,achievement:null},
 {id:'celebrations',name:'Celebration effects',threshold:125,achievement:null},
 {id:'advanced',name:'Advanced cosmetics',threshold:150,achievement:null},
 {id:'completionist',name:'Completionist collection',threshold:175,achievement:null},
 {id:'work-style',name:'Orbit timer',threshold:null,achievement:'collection.c.7'},
 {id:'streak-accent',name:'Dawn accent',threshold:null,achievement:'streak.365'},
 {id:'task-frame',name:'Laurel badge frame',threshold:null,achievement:'collection.h.7'},
 {id:'prism',name:'Prism collection',threshold:null,achievement:'collection.c.8'},
 {id:'summit',name:'Summit frame',threshold:null,achievement:'streak.730'},
] as const;
export type CosmeticFeature=typeof COSMETIC_FEATURES[number]['id'];
export interface Cosmetics {version:1|2;origin:'progression'|'legacy';grandfathered:CosmeticFeature[];accent:null|Accent;timer:TimerDecoration;frame:null|Exclude<BadgeFrame,'None'>;toast?:ToastStyle;celebration?:CelebrationStyle;sound?:NotificationSound;volume?:number}
export type CosmeticUnlocks=Record<string,{id:string}>;
export const cosmeticDefaults=():Cosmetics=>({version:2,origin:'progression',grandfathered:[],accent:null,timer:'Classic',frame:null,toast:'Default',celebration:'None',sound:'Default',volume:.25});
export const BASIC_THEMES=['JEQQI Default','Purple Night','Monochrome','Blue + White'];
export const cosmeticCount=(unlocks:CosmeticUnlocks)=>ACHIEVEMENTS.filter(a=>unlocks[a.id]?.id===a.id).length;
export const currentCosmeticUnlocks=():CosmeticUnlocks=>JSON.parse(localStorage.getItem(STORAGE_KEY)??'{}').achievements?.unlocks??{};
export function cosmeticAccess(state:Personalization,unlocks:CosmeticUnlocks,id:CosmeticFeature):boolean {const f=COSMETIC_FEATURES.find(f=>f.id===id)!;return state.cosmetics?.grandfathered.includes(id)===true||(f.threshold!==null?cosmeticCount(unlocks)>=f.threshold:unlocks[f.achievement!]?.id===f.achievement);}
export function cosmeticFeature(kind:'accent'|'timer'|'frame'|'toast'|'celebration'|'sound',value:string):CosmeticFeature|null {
 const special:Record<string,CosmeticFeature>={Dawn:'streak-accent',Orbit:'work-style',Laurel:'task-frame',Prism:'prism',Summit:'summit',Aurora:'completionist',Zenith:'completionist',Crown:'completionist',Capsule:'advanced',Radiant:'advanced'};
 return ['','None','Default','Classic'].includes(value)?null:special[value]??({accent:'accents',timer:'timer',frame:'frames',toast:'toasts',celebration:'celebrations',sound:'sounds'} as const)[kind];
}
export const themeFeature=(name:string):CosmeticFeature|null=>BASIC_THEMES.includes(name)?null:({'Obsidian Gold':'advanced','Completionist':'completionist'} as Record<string,CosmeticFeature>)[name]??'themes';
export function usedCosmetics(p:Personalization):CosmeticFeature[]{return [...new Set<CosmeticFeature>([
 ...(p.theme.enabled&&p.theme.preset!=='Custom'&&themeFeature(p.theme.preset)?[themeFeature(p.theme.preset)!]:[]),
 ...(p.dailyPalette?.enabled?['themes' as const]:[]),...(p.theme.preset==='Custom'?['colors' as const]:[]),
 ...(Object.values(p.sounds).some(s=>s.mode==='custom')?['sounds' as const]:[]),
 ...(Object.entries(p.toasts).some(([event,t])=>t.text.mode==='custom'||event!=='allTasksComplete'&&t.visual.mode==='custom')?['toasts' as const]:[]),
 ...(p.toasts.allTasksComplete.visual.mode==='custom'?['celebrations' as const]:[]),
 ...(['accent','timer','frame','toast','celebration','sound'] as const).map(k=>cosmeticFeature(k,p.cosmetics?.[k]??'')).filter((f):f is CosmeticFeature=>f!==null),
 ])];}
export function upgradeCosmetics(p:Personalization):Personalization {
 if(p.cosmetics?.version===2)return p;
 const old=p.cosmetics,grandfathered=[...new Set([...(old?.grandfathered??[]),...usedCosmetics(p)])];
 return {...p,cosmetics:{...cosmeticDefaults(),...old,version:2,origin:grandfathered.length>0||old===undefined||old.origin==='legacy'?'legacy':'progression',grandfathered}};
}
export function validateCosmetics(c:Cosmetics):void {assertLocal(c!==null&&Object.keys(c).every(k=>['version','origin','grandfathered','accent','timer','frame','toast','celebration','sound','volume'].includes(k))&&[1,2].includes(c.version)&&['legacy','progression'].includes(c.origin)&&Array.isArray(c.grandfathered)&&new Set(c.grandfathered).size===c.grandfathered.length&&c.grandfathered.every(id=>COSMETIC_FEATURES.some(f=>f.id===id))&&(c.origin==='legacy'||c.grandfathered.length===0)&&(c.accent===null||Object.hasOwn(ACCENTS,c.accent))&&TIMERS.includes(c.timer)&&(c.frame===null||FRAMES.includes(c.frame))&&(c.toast===undefined||TOAST_STYLES.includes(c.toast))&&(c.celebration===undefined||CELEBRATIONS.includes(c.celebration))&&(c.sound===undefined||NOTIFICATION_SOUNDS.includes(c.sound))&&(c.volume===undefined||Number.isFinite(c.volume)&&c.volume>=0&&c.volume<=1));}
export function cosmeticWrite(next:Personalization,before:Personalization,unlocks:CosmeticUnlocks):Personalization {const old=upgradeCosmetics(before).cosmetics!,c=next.cosmetics??cosmeticDefaults();validateCosmetics(c);assertLocal(c.grandfathered.every(id=>old.grandfathered.includes(id)));const result={...next,cosmetics:{...c,version:2 as const,origin:old.origin,grandfathered:old.grandfathered}};assertLocal(usedCosmetics(result).every(id=>cosmeticAccess(result,unlocks,id)));return result;}
export function cosmeticRestore(next:Personalization,before:Personalization,unlocks:CosmeticUnlocks):Personalization {const legacy=next.cosmetics??cosmeticDefaults();validateCosmetics(legacy);const grandfathered=[...new Set([...(upgradeCosmetics(before).cosmetics!.grandfathered),...legacy.grandfathered])],result:Personalization={...next,cosmetics:{...legacy,version:2,origin:grandfathered.length>0?'legacy':legacy.origin,grandfathered}};assertLocal(usedCosmetics(result).every(id=>cosmeticAccess(result,unlocks,id)));return result;}
