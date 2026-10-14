import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, test, vi } from "vitest";
import { CalendarSettings } from "../src/frontend/components/CalendarSettings.tsx";
import { WalletResetSettings } from "../src/frontend/components/WalletResetSettings.tsx";
import { DevCheckInTests } from "../src/frontend/components/DevCheckInTests.tsx";
import { checkInScenario, CHECK_IN_SCENARIOS } from "../src/frontend/utils/dev-checkin.ts";
import { repairCheckIn } from "../src/frontend/utils/check-in-repair.ts";
import { loadProductivity, saveProductivity } from "../src/frontend/utils/productivity.ts";
import { localDateKey } from "../src/frontend/utils/calendar.ts";
import { createFullBackup, restoreFullBackup } from "../src/frontend/utils/data-backup.ts";
import { productivity } from "./fixtures.ts";
import { timer } from "./fixtures.ts";
import { ProductivityHub } from "../src/frontend/components/ProductivityHub.tsx";

let r:ReactTestRenderer|undefined;
afterEach(()=>act(()=>{r?.unmount();r=undefined;}));
const select=(label:string)=>r!.root.findAllByType("select").find(n=>n.props["aria-label"]===label)!;
const change=(label:string,value:string)=>act(()=>select(label).props.onChange({target:{value}}));

test("Settings default Monday, save Sunday immediately, and new weekly reset derives that preference",()=>{
  act(()=>{r=create(<><CalendarSettings/><WalletResetSettings/></>);});
  expect(select("Week starts on").props.value).toBe(1);
  expect(select("Week starts on").findAllByType("option").map(n=>n.children.join(""))).toEqual(["Monday","Sunday"]);
  change("Week starts on","0");change("Break Wallet Auto-Reset","weekly");
  expect(select("Reset day").props.value).toBe(0);
  act(()=>r!.root.findByType("form").props.onSubmit({preventDefault:vi.fn()}));
  expect(loadProductivity().walletReset!.schedule.weekday).toBe(0);
  change("Week starts on","1");
  expect(loadProductivity().weekStartsOn).toBe(1);
  expect(loadProductivity().walletReset!.schedule.weekday).toBe(0);
});

test("explicit draft reset weekday and saved biweekly anchor survive calendar changes and reload",()=>{
  act(()=>{r=create(<><CalendarSettings/><WalletResetSettings/></>);});
  change("Break Wallet Auto-Reset","weekly");change("Reset day","4");change("Week starts on","0");
  change("Break Wallet Auto-Reset","biweekly");expect(select("Reset day").props.value).toBe(4);
  act(()=>r!.root.findByType("form").props.onSubmit({preventDefault:vi.fn()}));
  const before=loadProductivity().walletReset;
  change("Week starts on","1");expect(loadProductivity().walletReset).toEqual(before);
  act(()=>r!.unmount());act(()=>{r=create(<CalendarSettings/>);});expect(select("Week starts on").props.value).toBe(1);
});

test.each(CHECK_IN_SCENARIOS)("Dev %s is deterministic and cannot write profile/accounting/native state",scenario=>{
  vi.stubGlobal("__JEQQI_DEV_WALLET__",true);
  const before=JSON.stringify(localStorage), guard=vi.fn(), result=checkInScenario(guard,scenario);
  expect(guard).toHaveBeenCalledOnce();
  expect(result.current).toBe(scenario==="FAILED SESSION START"||scenario==="ONE-TIME REPAIR"?14:15);
  expect(result.longest).toBe(result.current);
  expect(result.store.timelineEvents.filter(e=>e.type==="check_in_logged")).toHaveLength(scenario==="FAILED SESSION START"?0:1);
  expect(result.store.manualEntries).toBeUndefined();expect(result.store.economy).toBeUndefined();expect(JSON.stringify(localStorage)).toBe(before);
});

test("Dev scenarios render results, require access, and production cannot invoke previews",()=>{
  vi.stubGlobal("__JEQQI_DEV_WALLET__",true);const guard=vi.fn();
  act(()=>{r=create(<DevCheckInTests requireAccess={guard}/>);});
  act(()=>r!.root.findAllByType("button")[0].props.onClick());
  expect(JSON.stringify(r!.toJSON())).toContain("session-start");
  vi.stubGlobal("__JEQQI_DEV_WALLET__",false);
  expect(()=>checkInScenario(guard,"AUTO CHECK-IN")).toThrow();
  expect(guard).toHaveBeenCalledOnce();expect(localStorage.length).toBe(0);
});

test("one-time explicit backup repair reconnects dated history, persists marker, and never recalculates rewards",()=>{
  const now=+new Date(2026,9,14,12), dates=Array.from({length:13},(_,i)=>localDateKey(new Date(2026,8,30+i)));
  saveProductivity(productivity({checkInDates:[...dates,"2026-10-14"]}));
  const before=loadProductivity(), repaired=repairCheckIn(before,"2026-10-13",now);
  expect(repaired.checkInDates).toHaveLength(15);expect(repaired.economy).toEqual(before.economy);
  expect(repaired.checkInRepair).toEqual({version:1,date:"2026-10-13",appliedAt:now,source:"owner-local-backup-repair"});
  expect(repaired.timelineEvents.at(-1)).toMatchObject({timestamp:new Date(now).toISOString(),metadata:{date:"2026-10-13",source:"migration-repair"}});
  saveProductivity(repaired);const backup=JSON.stringify(createFullBackup());localStorage.clear();restoreFullBackup(backup);
  const restored=loadProductivity();expect(repairCheckIn(restored,"2026-10-13",now+100)).toBe(restored);
  expect(restored.economy).toEqual(before.economy);expect(restored.checkInRepair).toEqual(repaired.checkInRepair);
  expect(()=>repairCheckIn(restored,"2026-10-12",now)).toThrow();
  const invalid=JSON.parse(backup);invalid.productivity.checkInRepair.date="2026-02-31";
  const snapshot=localStorage.getItem("thirdtimer_productivity_v1");expect(()=>restoreFullBackup(JSON.stringify(invalid))).toThrow();expect(localStorage.getItem("thirdtimer_productivity_v1")).toBe(snapshot);
});

test("changing the week preference immediately moves All-view headings without changing tasks",()=>{
  vi.setSystemTime(new Date(2026,9,18,12));
  const store=productivity({weekStartsOn:1});store.tasks[0].dueDate="2026-10-19";
  const tasks=structuredClone(store.tasks);
  act(()=>{r=create(<ProductivityHub store={store} setStore={()=>{}} timerState={timer()} breakBalance={0}/>);});
  expect(r!.root.findByProps({"data-period":"Next Week"})).toBeDefined();
  act(()=>r!.update(<ProductivityHub store={{...store,weekStartsOn:0}} setStore={()=>{}} timerState={timer()} breakBalance={0}/>));
  expect(r!.root.findByProps({"data-period":"This Week"})).toBeDefined();
  expect(r!.root.findAllByProps({"data-period":"Next Week"})).toHaveLength(0);
  expect(store.tasks).toEqual(tasks);
});

test("invalid calendar preference is rejected before backup restore changes the profile",()=>{
  saveProductivity(productivity());const backup=createFullBackup(), before=localStorage.getItem("thirdtimer_productivity_v1");
  backup.productivity.weekStartsOn=7;
  expect(()=>restoreFullBackup(JSON.stringify(backup))).toThrow();
  expect(localStorage.getItem("thirdtimer_productivity_v1")).toBe(before);
});
