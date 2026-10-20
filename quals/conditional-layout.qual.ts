import { expect,test,vi } from "vitest";
import { emptyLayout,layoutStorage,LAYOUT_KEY } from "../src/frontend/utils/dev-layout.ts";
import { migrateVariants,selectVariant,variantStore,profileStore,otherVariant,initializeVariants,mergeVariant,archiveVariantImport } from "../src/frontend/utils/conditional-layout.ts";
const access=()=>{};
const item=(n:number)=>({dx:n,dy:0,width:null,height:null,fontSize:n+20});
test("legacy arrangements migrate only to the actual display variant; unaffected screens stay shared",()=>{
 const old={...emptyLayout(),desktop:{"main-tasks--branding":item(1),"settings--settings-timer":item(2)}};
 const next=migrateVariants(old,"visible");
 expect(selectVariant(next,"visible")).toEqual(old);
 expect(selectVariant(next,"hidden").desktop).toEqual({"settings--settings-timer":item(2)});
 expect(migrateVariants(next,"hidden")).toEqual(next);
});
test.each(["visible","hidden"] as const)("%s saves independently at every breakpoint",variant=>{
 localStorage.clear();const store=variantStore(localStorage,variant),other=variantStore(localStorage,otherVariant(variant));
 const a=layoutStorage(access,store),b=layoutStorage(access,other);
 for(const bp of ["narrow","desktop","wide"] as const){const layout=a.load();layout[bp]["main-tasks--branding"]=item(bp.length);a.save(layout);}
 expect(b.load()).toEqual(emptyLayout());expect(a.load().wide["main-tasks--branding"]).toEqual(item(4));
 const layout=b.load();layout.desktop["main-tasks--branding"]=item(99);b.save(layout);
 expect(a.load().desktop["main-tasks--branding"]).toEqual(item(7));expect(b.load().desktop["main-tasks--branding"].fontSize).toBe(119);
});
test("profile namespaces cannot inherit another user's layouts",()=>{
 localStorage.clear();const a=profileStore(access,localStorage,"local:a"),b=profileStore(access,localStorage,"user:b");
 a.setItem(LAYOUT_KEY,JSON.stringify({...emptyLayout(),desktop:{branding:item(1)}}));expect(b.getItem(LAYOUT_KEY)).toBeNull();
 b.setItem(LAYOUT_KEY,JSON.stringify(emptyLayout()));expect(JSON.parse(a.getItem(LAYOUT_KEY)!).desktop.branding.dx).toBe(1);
});
test("copying a selected variant replaces only that variant and retains shared settings",()=>{
 localStorage.clear();const a=layoutStorage(access,variantStore(localStorage,"visible")),b=layoutStorage(access,variantStore(localStorage,"hidden"));
 a.save({...emptyLayout(),wide:{"main-tasks--branding":item(2),"settings--settings-timer":item(4)}});b.save(a.load());
 expect(a.load()).toEqual(b.load());b.save({...b.load(),wide:{...b.load().wide,"main-tasks--branding":item(8)}});
 expect(a.load().wide["main-tasks--branding"].dx).toBe(2);
});

test("migration archives the exact previous layout/checkpoint bytes before writing and is idempotent",()=>{
 const raw=JSON.stringify({...emptyLayout(),desktop:{"main-tasks--branding":item(2)}}),checkpoints="[ ]";
 localStorage.setItem(LAYOUT_KEY,raw);localStorage.setItem("jeqqi.dev.layout.checkpoints.v1",checkpoints);
 initializeVariants(access,localStorage,"visible");const archive=localStorage.getItem("jeqqi.dev.layout.before-variants.v1")!;
 expect(JSON.parse(archive).records[LAYOUT_KEY]).toBe(raw);expect(JSON.parse(archive).records["jeqqi.dev.layout.checkpoints.v1"]).toBe(checkpoints);
 initializeVariants(access,localStorage,"hidden");expect(localStorage.getItem("jeqqi.dev.layout.before-variants.v1")).toBe(archive);
 expect(localStorage.getItem("jeqqi.dev.layout.checkpoints.v1.hidden")).toBeNull();
 expect(selectVariant(JSON.parse(localStorage.getItem(LAYOUT_KEY)!),"hidden").desktop).toEqual({});
});
test("failed migration backup never changes working or saved layouts",()=>{
 localStorage.setItem(LAYOUT_KEY,JSON.stringify({...emptyLayout(),desktop:{branding:item(2)}}));const raw=localStorage.getItem(LAYOUT_KEY);
 const store={getItem:(key:string)=>localStorage.getItem(key),setItem:()=>{throw Error("quota");}};
 expect(()=>initializeVariants(access,store,"visible")).toThrow("quota");expect(localStorage.getItem(LAYOUT_KEY)).toBe(raw);
});
test("a failed profile claim prevents writes instead of stealing another profile",()=>{
 const store=profileStore(access,{getItem:()=>null,setItem:()=>{throw Error("quota");}},"local:a");
 expect(()=>store.setItem(LAYOUT_KEY,"{}")).toThrow();expect(store.getItem(LAYOUT_KEY)).toBeNull();
});
test("shared Settings edits propagate while main variants remain isolated",()=>{
 const full=migrateVariants({...emptyLayout(),desktop:{"main-tasks--branding":item(1),"settings--settings-timer":item(2)}},"visible");
 const next=mergeVariant(full,{...selectVariant(full,"hidden"),desktop:{"settings--settings-timer":item(8)}},"hidden");
 expect(selectVariant(next,"visible").desktop["settings--settings-timer"].dx).toBe(8);
 expect(selectVariant(next,"visible").desktop["main-tasks--branding"].dx).toBe(1);
});
test("a malformed hidden override restores only its own last-known-good region",async()=>{
 const {repairDevLayout}=await import("../src/frontend/utils/layout-recovery.ts");
 const good=migrateVariants({...emptyLayout(),desktop:{"main-tasks--branding":item(1)}},"visible");good.desktop["sh--main-tasks--branding"]=item(3);
 const damaged=structuredClone(good);damaged.desktop["sh--main-tasks--branding"].fontSize=-1;
 localStorage.setItem(LAYOUT_KEY,JSON.stringify(damaged));localStorage.setItem("jeqqi.dev.layout.good.v1",JSON.stringify(good));localStorage.setItem("jeqqi.dev.layout.revision","element-2");
 const result=repairDevLayout(access,localStorage);expect(result.layout).toEqual(good);expect(result.warnings).toContain("desktop: sh--main-tasks--branding");
});
test("full Dev backup restores both variants, profiles and raw recovery archives without unrelated keys",async()=>{
 vi.resetModules();vi.stubGlobal("__JEQQI_DEV_WALLET__",true);
 const {createFullBackup,restoreFullBackup}=await import("../src/frontend/utils/data-backup.ts");
 const raw=JSON.stringify(mergeVariant(migrateVariants({...emptyLayout(),desktop:{"main-tasks--branding":item(4)}},"hidden"),{...emptyLayout(),desktop:{"main-tasks--branding":item(7)}},"visible"));
 localStorage.setItem(LAYOUT_KEY,raw);localStorage.setItem("jeqqi.dev.layout.startup-archive.v2.example","original bytes");localStorage.setItem("not_a_layout","secret");
 const backup=createFullBackup();expect(backup.devLayouts?.[LAYOUT_KEY]).toBe(raw);expect(backup.devLayouts?.not_a_layout).toBeUndefined();
 localStorage.setItem(LAYOUT_KEY,JSON.stringify(emptyLayout()));restoreFullBackup(JSON.stringify(backup));expect(localStorage.getItem(LAYOUT_KEY)).toBe(raw);
 expect(localStorage.getItem("jeqqi.dev.layout.startup-archive.v2.example")).toBe("original bytes");
 expect(()=>restoreFullBackup(JSON.stringify({...backup,devLayouts:{"jeqqi.salah":"{}"}}))).toThrow();
});
test.each([false,true])("header visibility %s never determines whether a prayer is due",async showTimes=>{
 const {salahDefaults,dueSalah}=await import("../src/frontend/utils/salah.ts"),{prayerDay,prayerDate}=await import("../src/frontend/utils/prayer-times.ts");
 const state=salahDefaults();state.settings.enabled=true;state.settings.showTimes=showTimes;const at=Date.now(),prayer=prayerDay(state.settings,prayerDate(state.settings,at))[2];state.configuredAt=prayer.at-2000;
 expect(dueSalah(state,prayer.at,prayer.at-1000)?.key).toBe(prayer.key);state.settings.enabled=false;expect(dueSalah(state,prayer.at,prayer.at-1000)).toBeNull();
});

test("partial migration preserves existing scoped overrides and reports archived legacy conflicts",()=>{
 const old={...emptyLayout(),desktop:{"sv--main-tasks--branding":item(9),"main-tasks--branding":item(1)}};
 localStorage.setItem(LAYOUT_KEY,JSON.stringify(old));const notices=initializeVariants(access,localStorage,"visible");
 expect(layoutStorage(access,variantStore(localStorage,"visible")).load().desktop["main-tasks--branding"].dx).toBe(9);expect(notices.join()).toContain("existing variant preserved");
});
test("a malformed record changed during editing cannot erase the other variant on save",()=>{
 const store=layoutStorage(access,variantStore(localStorage,"visible"));localStorage.setItem(LAYOUT_KEY,"{truncated");expect(()=>store.save(emptyLayout())).toThrow();expect(localStorage.getItem(LAYOUT_KEY)).toBe("{truncated");
});

test("layout import makes a fresh immutable byte archive of both variants and checkpoint histories",()=>{
 const raw=JSON.stringify({...emptyLayout(),desktop:{"sv--branding":item(1),"sh--branding":item(9)}});localStorage.setItem(LAYOUT_KEY,raw);localStorage.setItem("jeqqi.dev.layout.checkpoints.v1.hidden","[ ]");
 const first=archiveVariantImport(access,localStorage),value=localStorage.getItem(first);localStorage.setItem(LAYOUT_KEY,JSON.stringify(emptyLayout()));const second=archiveVariantImport(access,localStorage);
 expect(second).not.toBe(first);expect(localStorage.getItem(first)).toBe(value);expect(JSON.parse(value!).records[LAYOUT_KEY]).toBe(raw);expect(JSON.parse(value!).records["jeqqi.dev.layout.checkpoints.v1.hidden"]).toBe("[ ]");
});
