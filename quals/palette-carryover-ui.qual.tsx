import {installCosmeticProfile} from './cosmetic-fixture.ts';
import React from "react";
import {act,create,type ReactTestRenderer} from "react-test-renderer";
import {afterEach,expect,test,vi} from "vitest";
import {WalletResetSettings} from "../src/frontend/components/WalletResetSettings.tsx";
import {DailyPaletteSettings} from "../src/frontend/components/DailyPaletteSettings.tsx";
import {DevDailyPaletteTest} from "../src/frontend/components/DevDailyPaletteTest.tsx";
import {DevWalletResetTest} from "../src/frontend/components/DevWalletResetTest.tsx";
import {dailyPaletteScenario} from "../src/frontend/utils/dev-daily-palette.ts";
import {simulateCarryover,CARRYOVER_SCENARIOS} from "../src/frontend/utils/dev-wallet-reset.ts";
import {defaults,loadPersonalization,selectPreset,setDailyPalette,effectiveTheme} from "../src/frontend/utils/personalization.ts";
import {loadProductivity,saveProductivity} from "../src/frontend/utils/productivity.ts";
import {configureWalletReset,makeResetSchedule,carryoverPolicy} from "../src/frontend/utils/wallet-reset.ts";
import {readFileSync} from "node:fs";
import {productivity} from "./fixtures.ts";
let r:ReactTestRenderer;afterEach(()=>act(()=>r?.unmount()));
test("Never disables carryover relevance; enabled schedule defaults Balanced; custom fields validate before saving",()=>{
 act(()=>{r=create(<WalletResetSettings/>);});const select=(label:string)=>r.root.findAllByProps({"aria-label":label}).find(n=>n.type==="select"||n.type==="input")!;
 expect(select("Carryover Bonus").props.value).toBe("balanced");expect(select("Carryover Bonus").props.disabled).toBe(true);
 act(()=>select("Break Wallet Auto-Reset").props.onChange({target:{value:"weekly"}}));expect(select("Carryover Bonus").props.disabled).toBe(false);
 act(()=>select("Carryover Bonus").props.onChange({target:{value:"custom"}}));
 act(()=>select("Carry over percentage").props.onChange({target:{value:"26"}}));expect(r.root.findByProps({type:"submit"}).props.disabled).toBe(true);
 act(()=>select("Carry over percentage").props.onChange({target:{value:"12.5"}}));act(()=>select("Maximum carryover minutes").props.onChange({target:{value:"20"}}));
 act(()=>r.root.findByType("form").props.onSubmit({preventDefault:vi.fn()}));expect(loadProductivity().walletReset!.carryover).toEqual({preset:"custom",percent:12.5,maximum:20});
});
test("carryover-only edits preserve a biweekly reset phase and never change current accounting",()=>{
 const start=+new Date(2026,9,11,12),store=configureWalletReset(productivity(),makeResetSchedule("biweekly",start),start,carryoverPolicy("off"));
 saveProductivity(store);vi.setSystemTime(new Date(2026,9,19,12));const baseline=loadProductivity();act(()=>{r=create(<WalletResetSettings/>);});
 act(()=>r.root.findAllByType("select").find(n=>n.props["aria-label"]==="Carryover Bonus")!.props.onChange({target:{value:"balanced"}}));
 act(()=>r.root.findByType("form").props.onSubmit({preventDefault:vi.fn()}));const saved=loadProductivity();expect(saved.walletReset!.nextReset).toBe(store.walletReset!.nextReset);
 expect({...saved,walletReset:baseline.walletReset}).toEqual(baseline);
});
test("daily Settings toggle applies today's palette and disabling restores the normal appearance",()=>{
 installCosmeticProfile(188);const normal=selectPreset(defaults(),"Forest");act(()=>{r=create(<DailyPaletteSettings state={normal}/>);});
 act(()=>r.root.findByProps({type:"checkbox"}).props.onChange({currentTarget:{checked:true}}));const state=loadPersonalization();
 act(()=>r.update(<DailyPaletteSettings state={state}/>));expect(JSON.stringify(r.toJSON())).toContain("Today's palette");expect(JSON.stringify(r.toJSON())).toContain("Next palette: Tomorrow");
 act(()=>r.root.findByProps({type:"checkbox"}).props.onChange({currentTarget:{checked:false}}));expect(effectiveTheme(loadPersonalization())).toEqual(defaults().theme);
});
test.each([false,true])("daily Dev preview is guarded and never writes profile data (Dev=%s)",dev=>{
 vi.stubGlobal("__JEQQI_DEV_WALLET__",dev);const guard=vi.fn(),before=JSON.stringify(localStorage);
 if(!dev){expect(()=>dailyPaletteScenario(guard)).toThrow();expect(guard).not.toHaveBeenCalled();}
 else {const today=dailyPaletteScenario(guard),next=dailyPaletteScenario(guard,today,true);expect(next.dailyPalette!.preset).not.toBe(today.dailyPalette!.preset);expect(dailyPaletteScenario(guard,next)).toEqual(next);}
 expect(JSON.stringify(localStorage)).toBe(before);
});
test("Dev preview exposes local-only scenarios and semantic previews",()=>{
 vi.stubGlobal("__JEQQI_DEV_WALLET__",true);act(()=>{r=create(<DevDailyPaletteTest requireAccess={()=>{}}/>);});
 act(()=>r.root.findAllByType("button").find(b=>b.children.join("")==="Generate today's palette")!.props.onClick());
 expect(r.root.findAllByProps({"aria-label":"Theme preview"})).toHaveLength(1);expect(localStorage.length).toBe(0);
});
test.each(CARRYOVER_SCENARIOS)("Dev carryover scenario %s matches the native accounting model without persistence",scenario=>{
 vi.stubGlobal("__JEQQI_DEV_WALLET__",true);const before=JSON.stringify(localStorage),r=simulateCarryover(()=>{},scenario);
 const expected={Balanced:6,"Cap test":15,Zero:0,Debt:-30,"Active Break":2,"Carryover Off":0};expect(r.after).toBe(expected[scenario]);expect(JSON.stringify(localStorage)).toBe(before);
 expect(r.store.walletReset!.events.length).toBe(r.before>0?1:0);expect(r.state.mode).toBe(scenario==="Active Break"?"breaking":"off_duty");
});
test("Dev carryover UI has all approved scenarios and production invocation is rejected",()=>{
 vi.stubGlobal("__JEQQI_DEV_WALLET__",true);act(()=>{r=create(<DevWalletResetTest requireAccess={()=>{}}/>);});for(const name of CARRYOVER_SCENARIOS)expect(r.root.findAllByType("button").some(b=>b.children.join("")===name)).toBe(true);
 vi.stubGlobal("__JEQQI_DEV_WALLET__",false);expect(()=>simulateCarryover(()=>{},"Balanced")).toThrow();
 const entry=readFileSync("src/frontend/index.tsx","utf8");expect(entry).toContain('const DevFeatureTests = typeof __JEQQI_DEV_WALLET__');
});
test("active branding uses the new expansion and tutorial punctuation without changing identities",()=>{
 expect(readFileSync("src/frontend/index.tsx","utf8")).toContain("Just Efficient Quiet Quality Intervals");expect(readFileSync("src/frontend/utils/tutorial.ts","utf8")).not.toMatch(/\bJEQQI\b/);
 const config=JSON.parse(readFileSync("src-tauri/tauri.conf.json","utf8"));expect(config.version).toBe("0.1.16");expect(config.identifier).toBe("com.jeqqi.desktop");expect(config.app.windows[0].title).toBe("J.E.Q.Q.I.");
});
