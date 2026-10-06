import { useEffect, useRef, useState } from "react";
import { coldTurkeyAdapter, coldTurkeyInfo, type ColdTurkeyInfo } from "../utils/cold-turkey-adapter.ts";
import { SchoolController, type SchoolGate, type SchoolStatus } from "../utils/school-youtube-controller.ts";
import { loadSchoolStore, newSchoolStore, type SchoolInput } from "../utils/school-youtube.ts";

export function useSchoolYoutube(input: SchoolInput, gate: SchoolGate, observedAt: number | null) {
  const current = useRef({ input, gate }); current.current = { input, gate };
  const mounted = useRef(false);
  const [status, setStatus] = useState<SchoolStatus>({ store: newSchoolStore(), busy: false, ready: false, lastCommand: null, receipt: null, failure: null, request: null });
  const [info, setInfo] = useState<ColdTurkeyInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<SchoolController | null>(null);
  controller.current ??= new SchoolController(coldTurkeyAdapter(), Date.now, value => {
    if (mounted.current) setStatus(previous => JSON.stringify(previous) === JSON.stringify(value) ? previous : value);
  });
  const usable = gate.mock || info !== null && info.executable !== null && !info.uiRunning && info.error === null;
  current.current.input = { ...input, adapterUsable: usable };
  const perform = async (work: () => Promise<void>) => {
    try { await work(); if (mounted.current) setError(null); }
    catch (failure) { if (mounted.current) setError(failure instanceof Error ? failure.message : String(failure)); }
  };
  const detect = async () => {
    const found = await coldTurkeyInfo();
    if (mounted.current) setInfo(found);
    return current.current.gate.mock || found.executable !== null && !found.uiRunning && found.error === null;
  };
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; controller.current!.dispose(); };
  }, []);
  const stored = loadSchoolStore();
  const configured = stored.settings.blockName !== "" || stored.history.some(pass => pass.intervals.some(interval => interval.endedAt === null));
  const identity = JSON.stringify([gate, stored.settings.enabled, stored.settings.blockName]);
  useEffect(() => {
    if (observedAt === null || !configured) return;
    void perform(async () => { await detect(); });
  }, [identity, observedAt === null]);
  const runtime = JSON.stringify(current.current.input);
  useEffect(() => {
    if (observedAt === null || configured && !gate.mock && info === null) return;
    void perform(() => controller.current!.tick(current.current.input, current.current.gate));
  }, [observedAt, runtime, identity, info]);
  return {
    status: { ...status, store: stored }, error, info, usable, task: input.task, dev: info?.dev === true,
    eligibility: () => controller.current!.eligibility(current.current.input),
    reconcile: () => perform(() => controller.current!.tick(current.current.input, current.current.gate)),
    retry: () => perform(async () => {
      const adapterUsable = await detect();
      await controller.current!.retry({ ...current.current.input, adapterUsable }, current.current.gate);
    }),
    testStart: () => perform(async () => {
      const adapterUsable = await detect();
      await controller.current!.testStart({ ...current.current.input, adapterUsable }, current.current.gate);
    }),
    grant: (minutes: number, purpose: string) => perform(async () => {
      const adapterUsable = await detect();
      await controller.current!.grant(minutes, purpose, { ...current.current.input, adapterUsable }, current.current.gate);
    }),
    testStop: async (minutes: number, purpose: string) => {
      const adapterUsable = await detect();
      try {
        await controller.current!.grant(minutes, purpose, { ...current.current.input, adapterUsable }, current.current.gate);
        const receipt = controller.current!.status.receipt;
        return controller.current!.status.failure ?? (receipt?.dispatch?.action === "stop" ? receipt : null);
      } finally { await controller.current!.end(current.current.input, current.current.gate); }
    },
    end: () => perform(() => controller.current!.end(current.current.input, current.current.gate)),
    canDisableReal: async () => {
      if (!configured) return true;
      await controller.current!.end(current.current.input, current.current.gate);
      const store = loadSchoolStore();
      return !store.settings.enabled && store.settings.blockName === "" || controller.current!.status.receipt?.success === true && !store.history.some(pass => pass.intervals.some(interval => interval.endedAt === null));
    },
  };
}
export type SchoolYoutubeRuntime = ReturnType<typeof useSchoolYoutube>;
