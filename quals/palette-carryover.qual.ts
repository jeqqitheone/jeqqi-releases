import {beforeEach} from 'vitest';
import {installCosmeticProfile} from './cosmetic-fixture.ts';
import {expect,test} from "vitest";
import {defaults,selectPreset,setColor,refreshDailyPalette,setDailyPalette,effectiveTheme,savePersonalization,loadPersonalization,foreground,contrast,themeVariables} from "../src/frontend/utils/personalization.ts";
import {configureWalletReset,makeResetSchedule,applyWalletReset,carryoverPolicy,carryoverPreview,validateWalletReset} from "../src/frontend/utils/wallet-reset.ts";
import {manualWalletBalance} from "../src/frontend/utils/manual-accounting.ts";
import {breakBalanceAt} from "../src/frontend/utils/behavior-session.ts";
import {breakBudget} from "../src/frontend/utils/timer-policy.ts";
import {productivity,timer} from "./fixtures.ts";
import {createFullBackup,restoreFullBackup} from "../src/frontend/utils/data-backup.ts";
import {saveProductivity,loadProductivity} from "../src/frontend/utils/productivity.ts";
import {buildAnalyticsSummary} from "../src/frontend/utils/analytics-engine.ts";
const day=+new Date(2026,9,11,12),boundary=+new Date(2026,9,12);
test("daily palette defaults off and preserves the independent normal custom choice",()=>{
 const normal=setColor(selectPreset(defaults(),"Forest"),"accent","#ff0099");
 expect(normal.dailyPalette?.enabled??false).toBe(false);
 const enabled=setDailyPalette(normal,true,day);expect(effectiveTheme(enabled).enabled).toBe(true);
 expect(enabled.theme).toEqual(normal.theme);expect(setDailyPalette(enabled,false,day).theme).toEqual(normal.theme);
 expect(effectiveTheme(setDailyPalette(enabled,false,day))).toEqual(normal.theme);
});
test("daily palette is stable through reload, backup and the entire civil day, then excludes the prior preset",()=>{
 const state=setDailyPalette(defaults(),true,day);savePersonalization(state);
 expect(refreshDailyPalette(JSON.parse(JSON.stringify(state)),day+3600000)).toEqual(state);
 const backup=createFullBackup();localStorage.clear();restoreFullBackup(JSON.stringify(backup));
 const saved=JSON.parse(localStorage.getItem("jeqqi.personalization.v1")!);expect(saved).toEqual(state);
 const next=refreshDailyPalette(saved,boundary+60000);expect(next.dailyPalette!.preset).not.toBe(state.dailyPalette!.preset);
 expect(refreshDailyPalette(next,boundary+7200000)).toBe(next);
 expect(next.theme).toEqual(state.theme);
});
test("daily selections retain semantic contrast and muted surfaces for 400 local dates",()=>{
 let state=setDailyPalette(defaults(),true,day);
 for(let n=0;n<400;n++){
  const before=state.dailyPalette!.preset;state=refreshDailyPalette(state,+new Date(2026,9,12+n,12));expect(state.dailyPalette!.preset).not.toBe(before);
  const colors=effectiveTheme(state).colors;Object.values(colors).forEach(c=>expect(contrast(c,foreground(c))).toBeGreaterThanOrEqual(4.5));
  const vars=themeVariables(colors);expect(vars["--jeqqi-accent-surface"]).not.toBe(colors.accent);
 }
});
test.each([[5,.5],[30,3],[60,6],[120,12],[240,15]])("Balanced retains partial positive credit %s → %s",(balance,after)=>{
 const store=configureWalletReset(productivity(),makeResetSchedule("daily",day),day),state=timer({mode:"off_duty",savedBreakMinutes:balance});
 const r=applyWalletReset(store,state,boundary);expect(manualWalletBalance(r.store,breakBalanceAt(r.state,boundary))).toBeCloseTo(after);
 expect(r.store.walletReset!.events[0]).toMatchObject({before:balance,after,carried:after,expired:balance-after,policy:{preset:"balanced",percent:10,maximum:15}});
 expect(applyWalletReset(r.store,r.state,boundary)).toEqual(r);expect(r.store.economy).toEqual(store.economy);validateWalletReset(r.store);
});
test.each([["off",60,0],["conservative",60,3],["conservative",240,10],["generous",60,12],["generous",240,30],["custom",60,9]] as const)("%s policy applies independently of task rewards",(preset,balance,after)=>{
 const p=carryoverPolicy(preset,preset==="custom"?15:undefined,preset==="custom"?20:undefined);
 const store=configureWalletReset(productivity(),makeResetSchedule("daily",day),day,p),r=applyWalletReset(store,timer({mode:"off_duty",savedBreakMinutes:balance}),boundary);
 expect(manualWalletBalance(r.store,r.state.savedBreakMinutes)).toBeCloseTo(after);expect(r.store.manualEntries).toEqual(store.manualEntries);
});
test.each([0,-30])("zero/debt %s never receives carryover or debt forgiveness",balance=>{
 const store=configureWalletReset(productivity(),makeResetSchedule("daily",day),day),state=timer({mode:"off_duty",savedBreakMinutes:balance}),r=applyWalletReset(store,state,boundary);
 expect(manualWalletBalance(r.store,r.state.savedBreakMinutes)).toBe(balance);expect(r.store.walletReset!.events).toEqual([]);
});
test("policy changes and Never do not move the wallet",()=>{
 const store=configureWalletReset(productivity(),makeResetSchedule("never",day),day,carryoverPolicy("generous"));
 expect(applyWalletReset(store,timer({mode:"off_duty",savedBreakMinutes:60}),boundary).state.savedBreakMinutes).toBe(60);
 expect(carryoverPreview(60,carryoverPolicy("balanced"))).toEqual({carried:6,expired:54,after:6});
 expect(carryoverPreview(-30,carryoverPolicy("balanced"))).toEqual({carried:0,expired:0,after:-30});
});
test("missed boundaries with unestablished state expire once without invented carryover or compounding",()=>{
 const store=configureWalletReset(productivity(),makeResetSchedule("weekly",day),day),at=day+30*86400000;
 const r=applyWalletReset(store,timer({mode:"off_duty",savedBreakMinutes:60}),at);
 expect(r.store.walletReset!.events).toHaveLength(1);expect(r.store.walletReset!.events[0]).toMatchObject({carried:0,expired:60,recovery:"unverified_boundary"});
 expect(applyWalletReset(JSON.parse(JSON.stringify(r.store)),r.state,at)).toEqual(r);
});
test("observed active Break resets at the actual boundary, spends retention and uses existing grace",()=>{
 const store=configureWalletReset(productivity(),makeResetSchedule("daily",day),day),start=boundary-60000;
 const state=timer({mode:"breaking",savedBreakMinutes:21,breakStartTime:start,runStartedAt:start,sessionStartedAt:start-60000,breakDebtGraceSeconds:60,...breakBudget(21,21,0,start,60)});
 const r=applyWalletReset(store,state,boundary+500,boundary-500);
 expect(r.state.mode).toBe("breaking");expect(r.store.walletReset!.events[0]).toMatchObject({before:20,carried:2,after:2,at:boundary});
 expect(manualWalletBalance(r.store,breakBalanceAt(r.state,boundary))).toBeCloseTo(2);
 expect(manualWalletBalance(r.store,breakBalanceAt(r.state,boundary+120000))).toBeCloseTo(0);
 expect(manualWalletBalance(r.store,breakBalanceAt(r.state,boundary+180000))).toBeCloseTo(0);
 expect(manualWalletBalance(r.store,breakBalanceAt(r.state,boundary+181000))).toBeCloseTo(-1/60);
});
test("retention is distinct from earned/taken Break, with exact backup and event provenance",()=>{
 const store=configureWalletReset(productivity(),makeResetSchedule("daily",day),day),r=applyWalletReset(store,timer({mode:"off_duty",savedBreakMinutes:60}),boundary);
 const a=buildAnalyticsSummary(r.store,null,boundary+1).debt;expect(a.expiredCreditMinutes).toBe(54);expect(a.carriedCreditMinutes).toBe(6);expect(a.breakEarnedMinutes).toBe(0);expect(a.breakTakenMinutes).toBe(0);
 saveProductivity(r.store);const backup=createFullBackup(r.state);localStorage.clear();restoreFullBackup(JSON.stringify(backup));expect(loadProductivity().walletReset).toEqual(r.store.walletReset);
 expect(r.store.timelineEvents.filter(e=>e.type==="wallet_auto_reset")).toHaveLength(1);
 expect(r.store.timelineEvents.find(e=>e.type==="wallet_auto_reset")!.metadata).toMatchObject({balanceBefore:60,balanceAfter:6,expiredCreditMinutes:54,carriedCreditMinutes:6,carryoverPreset:"balanced"});
});
test.each([[-1,15],[26,15],[10,-1],[10,61],[NaN,15]])("invalid custom carryover fails loudly (%s,%s)",(percent,maximum)=>expect(()=>carryoverPolicy("custom",percent,maximum)).toThrow());

test.each(["balanceMinutes","balanceAtStart","balanceAtEnd"])("a post-boundary %s settlement cannot establish historical carryover from its later balance",key=>{
 const store=configureWalletReset(productivity(),makeResetSchedule("daily",day),day),at=boundary+500;
 store.timelineEvents.push({id:"paused-after-boundary",timestamp:new Date(at).toISOString(),type:"focus_stopped",metadata:{[key]:60,sourceMode:"working"}});
 const r=applyWalletReset(store,timer({mode:"paused",savedBreakMinutes:60}),at,boundary-500);
 expect(r.store.walletReset!.events[0]).toMatchObject({carried:0,expired:60,recovery:"unverified_boundary",at});
});

beforeEach(()=>installCosmeticProfile(188));
