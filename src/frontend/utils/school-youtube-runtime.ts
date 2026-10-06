import { assertLocal } from "./local-records.ts";
import { loadSchoolStore } from "./school-youtube.ts";
import { SchoolController } from "./school-youtube-controller.ts";
import { coldTurkeyAdapter, coldTurkeyDevControl, coldTurkeyInfo } from "./cold-turkey-adapter.ts";
import { loadColdTurkeySettings } from "./cold-turkey-policy.ts";
import { loadLocalTimerState } from "./local-startup.ts";
import { loadProductivity } from "./productivity.ts";

export async function endSchoolAccessBeforeDataChange(): Promise<void> {
  const store = loadSchoolStore();
  if (store.activeId === null && !store.history.some(pass => pass.intervals.some(interval => interval.endedAt === null))) return;
  const control = await coldTurkeyDevControl();
  const info = await coldTurkeyInfo();
  const general = await loadColdTurkeySettings();
  const productivity = loadProductivity();
  const controller = new SchoolController(coldTurkeyAdapter());
  await controller.end({ state: await loadLocalTimerState(), task: productivity.tasks.find(task => task.id === productivity.activeTaskId) ?? null,
    adapterUsable: control.dev && !control.realEnabled || info.executable !== null && !info.uiRunning && info.error === null, pending: false },
    { runtimeId: control.runtimeId, mock: control.dev && !control.realEnabled, generalName: general.blockName });
  assertLocal(controller.status.receipt?.success && !loadSchoolStore().history.some(pass => pass.intervals.some(interval => interval.endedAt === null)));
  controller.dispose();
}
