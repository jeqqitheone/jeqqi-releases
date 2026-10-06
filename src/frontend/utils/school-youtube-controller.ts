import { assertLocal } from "./local-records.ts";
import type { ColdTurkeyAdapter, ColdTurkeyCommand, ColdTurkeyResult } from "./cold-turkey-sync.ts";
import { loadSchoolStore, saveSchoolStore, schoolActive, schoolAdvance, schoolEnd, schoolGrant, schoolRecover,
  schoolEligibility, schoolPassMinutes, SCHOOL_MINUTE, type SchoolInput, type SchoolStore } from "./school-youtube.ts";

export interface SchoolGate { runtimeId: string; mock: boolean; generalName: string }
export interface SchoolRequest { blockName: string; action: ColdTurkeyCommand; mock: boolean; result: ColdTurkeyResult | null }
export interface SchoolStatus {
  store: SchoolStore; busy: boolean; ready: boolean; lastCommand: ColdTurkeyCommand | null;
  receipt: ColdTurkeyResult | null; failure: ColdTurkeyResult | null; request: SchoolRequest | null;
}
// The controller journals access intent before CLI dispatch and closes exposure only on a successful Start receipt.
export class SchoolController {
  private tail: Promise<void> = Promise.resolve();
  private queued = 0;
  private keys = new Map<string, string>();
  private gateKey = "";
  private runtimeId = "";
  private latest: SchoolInput | null = null;
  private gate: SchoolGate | null = null;
  private disposed = false;
  private ready = false;
  private request: SchoolRequest | null = null;
  private failure: ColdTurkeyResult | null = null;
  constructor(private adapter: ColdTurkeyAdapter, private clock: () => number = Date.now, private changed: (status: SchoolStatus) => void = () => {}) {}
  get status(): SchoolStatus { return { store: loadSchoolStore(), busy: this.queued > 0, ready: this.ready, lastCommand: this.request?.action ?? null,
    receipt: this.request?.result ?? null, failure: this.failure, request: this.request }; }
  private publish() { this.changed(this.status); }
  private save(store: SchoolStore) {
    if (JSON.stringify(store) !== JSON.stringify(loadSchoolStore())) saveSchoolStore(store);
  }
  eligibility(input: SchoolInput) {
    const store = loadSchoolStore();
    const unsettled = store.history.some(pass => pass.id !== store.activeId && pass.intervals.some(interval => interval.endedAt === null));
    return schoolEligibility(store, { ...input, adapterUsable: input.adapterUsable && this.failure === null,
      pending: input.pending || !this.ready || this.queued > 0 || unsettled }, this.clock());
  }
  tick(input: SchoolInput, gate: SchoolGate, force = false): Promise<void> {
    assertLocal(typeof gate.runtimeId === "string" && gate.runtimeId.length > 0);
    this.latest = input; this.gate = gate; this.runtimeId = gate.runtimeId;
    const original = loadSchoolStore();
    assertLocal(original.settings.blockName === "" || original.settings.blockName !== gate.generalName);
    assertLocal(original.pending?.patch.blockName === undefined || original.pending.patch.blockName !== gate.generalName);
    const gateKey = JSON.stringify([gate.runtimeId, gate.mock]);
    const permissionChanged = this.gateKey !== "" && this.gateKey !== gateKey;
    const recovered = schoolRecover(original, gate.runtimeId, this.clock());
    const safe = permissionChanged ? schoolEnd(recovered, "adapter_failure", this.clock()) : recovered;
    const decision = schoolAdvance(safe, { ...input, adapterUsable: input.adapterUsable && this.failure === null }, this.clock());
    this.save(decision.store);
    const initialize = this.gateKey !== gateKey; this.gateKey = gateKey;
    const names = [...new Set(decision.store.history.filter(pass => pass.intervals.some(interval => interval.endedAt === null)).map(pass => pass.blockName))];
    assertLocal(names.every(name => name !== gate.generalName));
    const name = decision.store.settings.blockName;
    if (name === "" && names.length === 0) { this.publish(); return this.tail; }
    if (initialize) { this.ready = false; this.enqueue(name, "start", true); }
    names.filter(previous => previous !== name).forEach(previous => { this.enqueue(previous, "start", force); });
    this.enqueue(name, decision.desired, force && !initialize);
    this.publish(); return this.tail;
  }
  private enqueue(name: string, action: ColdTurkeyCommand, force = false) {
    if (name === "") return;
    const key = JSON.stringify([name, action, this.gateKey]);
    if (!force && key === this.keys.get(name)) return;
    this.keys.set(name, key); this.queued++;
    this.tail = this.tail.then(async () => {
      try { await this.execute(name, action); }
      finally { this.queued--; this.publish(); }
    });
  }
  private async execute(name: string, action: ColdTurkeyCommand): Promise<void> {
    if (this.disposed || loadSchoolStore().runtimeId !== this.runtimeId) return;
    assertLocal(name !== this.gate!.generalName);
    let store = loadSchoolStore();
    if (action === "stop") {
      const decision = schoolAdvance(store, this.latest!, this.clock()); this.save(decision.store); store = decision.store;
      if (decision.desired !== "stop" || this.latest!.pending || !this.ready || this.failure !== null || store.settings.blockName !== name) { this.keys.delete(name); return; }
      const active = schoolActive(store)!;
      assertLocal(!active.intervals.some(interval => interval.endedAt === null));
      this.save({ ...store, history: store.history.map(pass => pass.id === active.id ? { ...pass, intervals: [...pass.intervals, { startedAt: this.clock(), endedAt: null, reason: null, mock: this.gate!.mock }] } : pass) });
    }
    this.request = { blockName: name, action, mock: this.gate!.mock, result: null }; this.publish();
    let result: ColdTurkeyResult;
    try {
      result = await this.adapter(name, action);
      assertLocal(result.dispatch?.blockName === name && result.dispatch.action === action);
      assertLocal(result.dispatch.args === null || JSON.stringify(result.dispatch.args) === JSON.stringify([`-${action}`, name]));
      assertLocal(!result.mock || result.dispatch.args === null);
      assertLocal(!result.success || result.mock || result.exitCode === 0 && result.dispatch.args !== null);
    }
    catch (error) { result = { success: false, mock: this.gate!.mock, exitCode: null, error: error instanceof Error ? error.message : String(error) }; }
    if (this.disposed || loadSchoolStore().runtimeId !== this.runtimeId) return;
    this.request = { ...this.request!, result };
    if (action === "stop") {
      store = loadSchoolStore();
      this.save({ ...store, history: store.history.map(pass => pass.blockName === name
        ? { ...pass, intervals: pass.intervals.map(interval => interval.endedAt === null ? { ...interval, mock: result.mock } : interval) } : pass) });
    }
    if (!result.success) {
      this.failure = result; this.ready = false;
      this.save(schoolEnd(loadSchoolStore(), "adapter_failure", this.clock()));
      if (action === "stop") {
        this.keys.set(name, JSON.stringify([name, "start", this.gateKey]));
        await this.execute(name, "start");
      }
      return;
    }
    if (action === "start") {
      const now = this.clock(); store = loadSchoolStore();
      const canClose = (interval: import("./school-youtube.ts").SchoolInterval) => interval.endedAt === null && (!result.mock || interval.mock === true);
      const closed = store.history.some(pass => pass.blockName === name && pass.endedAt !== null && pass.intervals.some(canClose));
      const history = store.history.map(pass => {
        const intervals = pass.blockName === name ? pass.intervals.map(interval => canClose(interval)
          ? { ...interval, endedAt: now, reason: pass.endReason ?? "left_work" as const } : interval) : pass.intervals;
        return { ...pass, intervals, actualMinutes: schoolPassMinutes({ ...pass, intervals }, now) };
      });
      this.save({ ...store, history, cooldownUntil: closed ? Math.max(store.cooldownUntil, now + store.settings.cooldown * SCHOOL_MINUTE) : store.cooldownUntil });
      this.ready = name === store.settings.blockName && !history.some(pass => pass.intervals.some(interval => interval.endedAt === null));
    }
  }
  grant(minutes: number, purpose: string, input: SchoolInput, gate: SchoolGate): Promise<void> {
    assertLocal(this.eligibility(input).reason === null);
    this.save(schoolGrant(loadSchoolStore(), input, minutes, purpose, this.clock(), crypto.randomUUID()));
    return this.tick(input, gate);
  }
  end(input: SchoolInput, gate: SchoolGate): Promise<void> {
    this.save(schoolEnd(loadSchoolStore(), "ended_manually", this.clock()));
    return this.tick(input, gate);
  }
  retry(input: SchoolInput, gate: SchoolGate): Promise<void> {
    this.failure = null; return this.tick(input, gate, true);
  }
  testStart(input: SchoolInput, gate: SchoolGate): Promise<void> {
    this.save(schoolEnd(loadSchoolStore(), "ended_manually", this.clock()));
    return this.retry(input, gate);
  }
  dispose() { this.disposed = true; }
}
