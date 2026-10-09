import { assertLocal } from "./local-records.ts";
import { coldTurkeyFlag, type ColdTurkeyAdapter, type ColdTurkeyAction, type ColdTurkeyResult } from "./cold-turkey-sync.ts";
import { loadSchoolStore, saveSchoolStore, schoolActive, schoolAdvance, schoolEnd, schoolGrant, schoolRecover,
  schoolEligibility, schoolPassMinutes, schoolProtectionPending, schoolGrantExposure, SCHOOL_DELAY, SCHOOL_SLICE, SCHOOL_SLICE_GAP, SCHOOL_MINUTE,
  type SchoolInput, type SchoolPass, type SchoolStore } from "./school-youtube.ts";

export interface SchoolGate { runtimeId: string; mock: boolean; generalName: string }
export interface SchoolRequest {
  blockName: string; action: ColdTurkeyAction; mock: boolean; result: ColdTurkeyResult | null;
  passId?: string; slice?: number; attemptId?: string;
}
export interface SchoolStatus {
  store: SchoolStore; busy: boolean; ready: boolean; lastCommand: ColdTurkeyAction | null;
  receipt: ColdTurkeyResult | null; failure: ColdTurkeyResult | null; request: SchoolRequest | null;
}
export class SchoolController {
  private tail: Promise<void> = Promise.resolve();
  private queued = 0;
  private gateKey = "";
  private latest: SchoolInput | null = null;
  private gate: SchoolGate | null = null;
  private disposed = false;
  private ready = false;
  private request: SchoolRequest | null = null;
  private failure: ColdTurkeyResult | null = null;
  private recoveryKeys = new Set<string>();
  constructor(private adapter: ColdTurkeyAdapter, private clock: () => number = Date.now, private changed: (status: SchoolStatus) => void = () => {}) {}
  get status(): SchoolStatus { return { store: loadSchoolStore(), busy: this.queued > 0, ready: this.ready, lastCommand: this.request?.action ?? null,
    receipt: this.request?.result ?? null, failure: this.failure, request: this.request }; }
  private publish() { this.changed(this.status); }
  private save(store: SchoolStore) {
    if (JSON.stringify(store) !== JSON.stringify(loadSchoolStore())) saveSchoolStore(store);
  }
  private update(id: string, change: (pass: SchoolPass) => SchoolPass) {
    const store = loadSchoolStore();
    this.save({ ...store, history: store.history.map(pass => pass.id === id ? change(pass) : pass) });
  }
  eligibility(input: SchoolInput) {
    const store = loadSchoolStore();
    const unsettled = store.history.some(pass => pass.id !== store.activeId && schoolProtectionPending(pass, this.clock()));
    return schoolEligibility(store, { ...input, adapterUsable: input.adapterUsable && this.failure === null,
      pending: input.pending || !this.ready || this.queued > 0 || unsettled }, this.clock());
  }
  tick(input: SchoolInput, gate: SchoolGate): Promise<void> {
    assertLocal(!this.disposed);
    assertLocal(typeof gate.runtimeId === "string" && gate.runtimeId.length > 0);
    this.latest = input; this.gate = gate;
    const original = loadSchoolStore();
    assertLocal(original.settings.blockName === "" || original.settings.blockName !== gate.generalName);
    assertLocal(original.pending?.patch.blockName === undefined || original.pending.patch.blockName !== gate.generalName);
    assertLocal(original.history.filter(pass => schoolProtectionPending(pass, this.clock())).every(pass => pass.blockName !== gate.generalName));
    const gateKey = JSON.stringify([gate.runtimeId, gate.mock]);
    const permissionChanged = this.gateKey !== "" && this.gateKey !== gateKey;
    const recovered = schoolRecover(original, gate.runtimeId, this.clock());
    const abandoned = this.gateKey === "" && ["prepared", "granting"].includes(schoolActive(recovered)?.native?.phase ?? "");
    const safe = permissionChanged || abandoned ? schoolEnd(recovered, "adapter_failure", this.clock()) : recovered;
    this.save(schoolAdvance(safe, input, this.clock()).store);
    this.gateKey = gateKey; this.ready = true;
    this.queued++;
    this.tail = this.tail.then(async () => {
      try { await this.reconcile(); }
      finally { this.queued--; this.publish(); }
    });
    this.publish(); return this.tail;
  }
  private live() { return !this.disposed && loadSchoolStore().runtimeId === this.gate!.runtimeId; }
  private async dispatch(request: SchoolRequest): Promise<ColdTurkeyResult> {
    assertLocal(request.blockName !== this.gate!.generalName);
    this.request = request; this.publish();
    let result: ColdTurkeyResult;
    try {
      result = await this.adapter(request.blockName, request.action);
      assertLocal(result.dispatch?.blockName === request.blockName && result.dispatch.action === request.action);
      assertLocal(result.dispatch.args === null || JSON.stringify(result.dispatch.args) === JSON.stringify([coldTurkeyFlag(request.action), request.blockName]));
      assertLocal(!result.mock || result.dispatch.args === null);
      assertLocal(!result.success || result.mock || result.exitCode === 0 && result.dispatch.args !== null);
    }
    catch (error) { result = { success: false, mock: false, exitCode: null, error: error instanceof Error ? error.message : String(error) }; }
    this.request = { ...request, result };
    if (!result.success) this.failure = result;
    return result;
  }
  private async reconcile() {
    if (!this.live()) return;
    this.save(schoolAdvance(loadSchoolStore(), this.latest!, this.clock()).store);
    const store = loadSchoolStore();
    for (const pass of store.history.filter(p => p.id !== store.activeId && schoolProtectionPending(p, this.clock()))) {
      const key = JSON.stringify([pass.id, this.gateKey]);
      const prior = pass.native?.revoke;
      if (this.recoveryKeys.has(key) || prior?.runtimeId === this.gateKey && prior.receipt !== null) continue;
      this.recoveryKeys.add(key);
      await this.revoke(pass);
    }
    if (!this.live() || this.failure !== null) return;
    const active = schoolActive(loadSchoolStore());
    if (!active?.native || this.latest!.pending || !this.latest!.adapterUsable) return;
    const n = active.native;
    const boundary = n.slices.at(-1)?.accessEndsAt ?? -Infinity;
    if ((n.phase === "prepared" || n.phase === "between") && n.slice < n.totalSlices && this.clock() >= boundary + SCHOOL_SLICE_GAP) await this.grantSlice(active);
  }
  private async grantSlice(pass: SchoolPass) {
    const now = this.clock(), n = pass.native!;
    const attemptId = crypto.randomUUID(), index = n.slice + 1;
    const slice = { attemptId, passId: pass.id, index, dispatchedAt: now, accessStartsAt: now + SCHOOL_DELAY,
      accessEndsAt: now + SCHOOL_DELAY + SCHOOL_SLICE, outcome: "pending" as const, mock: this.gate!.mock, receipt: null };
    this.update(pass.id, p => ({ ...p, native: { ...n, phase: "granting", slice: index, plannedSeconds: n.plannedSeconds + 900, slices: [...n.slices, slice] },
      intervals: [...p.intervals, { startedAt: slice.accessStartsAt, endedAt: slice.accessEndsAt, reason: "expired", mock: slice.mock, uncertain: true }] }));
    const runtimeId = this.gate!.runtimeId;
    const result = await this.dispatch({ blockName: pass.blockName, action: "grant_delay_break", mock: this.gate!.mock, result: null, passId: pass.id, slice: index, attemptId });
    if (!this.live() || loadSchoolStore().runtimeId !== runtimeId) return;
    // Receipt completion supplies a conservative upper bound before a subsequent non-idempotent grant.
    const completedAt = this.clock();
    const anchor = Math.max(completedAt, now, loadSchoolStore().history.find(p => p.id === pass.id)!.native!.observedAt);
    const accessStartsAt = anchor + SCHOOL_DELAY, accessEndsAt = accessStartsAt + SCHOOL_SLICE;
    this.save(schoolAdvance(loadSchoolStore(), this.latest!, completedAt).store);
    this.update(pass.id, p => {
      const dispatched = schoolGrantExposure(result);
      const intervals = p.intervals.map((interval, i) => i === index - 1 ? { ...interval, startedAt: accessStartsAt, endedAt: dispatched ? accessEndsAt : accessStartsAt,
        uncertain: dispatched && (!result.success || p.endReason === "timing_interrupted"), mock: result.mock } : interval);
      const slices = p.native!.slices.map(s => s.attemptId === attemptId ? { ...s, accessStartsAt, accessEndsAt,
        outcome: result.success ? "completed" as const : dispatched ? "uncertain" as const : "not_dispatched" as const, receipt: result, mock: result.mock } : s);
      return { ...p, intervals, native: { ...p.native!, observedAt: completedAt,
        plannedSeconds: slices.filter(s => s.outcome !== "not_dispatched").length * 900,
        consumedSeconds: Math.min(p.native!.requestedSeconds, schoolPassMinutes({ ...p, intervals }, completedAt) * 60),
        phase: p.endedAt === null && result.success ? "countdown" : p.native!.phase,
        slices } };
    });
    if (!result.success) this.save(schoolEnd(loadSchoolStore(), "adapter_failure", completedAt));
    const ended = loadSchoolStore().history.find(p => p.id === pass.id)!;
    if (ended.endedAt !== null && schoolProtectionPending(ended, completedAt)) {
      this.recoveryKeys.add(JSON.stringify([pass.id, this.gateKey]));
      await this.revoke(ended);
    }
  }
  private async revoke(pass: SchoolPass) {
    const attemptId = crypto.randomUUID(), runtimeId = this.gateKey;
    const controllerRuntime = this.gate!.runtimeId;
    if (pass.native) this.update(pass.id, p => ({ ...p, native: { ...p.native!, phase: "revoking", revoke: { attemptId, runtimeId, at: this.clock(), receipt: null } } }));
    const action = pass.native ? "revoke_delay_break" : "start";
    const result = await this.dispatch({ blockName: pass.blockName, action, mock: this.gate!.mock, result: null, passId: pass.id, slice: pass.native?.slice, attemptId });
    if (!this.live() || loadSchoolStore().runtimeId !== controllerRuntime) return;
    const now = this.clock();
    const closedLegacy = pass.native === undefined && result.success && pass.intervals.some(interval => interval.endedAt === null && (!result.mock || interval.mock === true));
// The controller journals access intent before CLI dispatch and closes exposure only on a successful Start receipt.
    // That rule remains solely for legacy STOP-style passes; native recovery uses a finite-break revoke.
    this.update(pass.id, p => {
      const intervals = p.intervals.map(interval => result.success && (!result.mock || interval.mock === true) && !interval.uncertain
        ? { ...interval, endedAt: Math.max(interval.startedAt, Math.min(interval.endedAt ?? now, now)), reason: p.endReason! } : interval);
      return { ...p, intervals, actualMinutes: schoolPassMinutes({ ...p, intervals }, now),
        ...(p.native && { native: { ...p.native, consumedSeconds: Math.min(p.native.requestedSeconds, schoolPassMinutes({ ...p, intervals }, now) * 60),
          phase: result.success && p.endReason !== "adapter_failure" ? p.endReason === "expired" ? "completed" : "interrupted" : "failed", revoke: { attemptId, runtimeId, at: now, receipt: result } } }) };
    });
    const recovered = loadSchoolStore();
    this.save({ ...recovered, cooldownUntil: closedLegacy ? Math.max(recovered.cooldownUntil, now + recovered.settings.cooldown * SCHOOL_MINUTE) : recovered.cooldownUntil });
  }
  grant(minutes: number, purpose: string, input: SchoolInput, gate: SchoolGate): Promise<void> {
    assertLocal(!this.disposed && this.gateKey === JSON.stringify([gate.runtimeId, gate.mock]));
    assertLocal(this.eligibility(input).reason === null);
    this.save(schoolGrant(loadSchoolStore(), input, minutes, purpose, this.clock(), crypto.randomUUID()));
    return this.tick(input, gate);
  }
  end(input: SchoolInput, gate: SchoolGate): Promise<void> {
    assertLocal(!this.disposed);
    this.save(schoolEnd(loadSchoolStore(), "ended_manually", this.clock()));
    return this.tick(input, gate);
  }
  retry(input: SchoolInput, gate: SchoolGate): Promise<void> {
    assertLocal(!this.disposed);
    // Recovery retry never dispatches a grant, including an unfinished active pass.
    this.save(schoolEnd(loadSchoolStore(), "ended_manually", this.clock()));
    this.failure = null; this.recoveryKeys.clear();
    const store = loadSchoolStore();
    this.save({ ...store, history: store.history.map(p => p.native && schoolProtectionPending(p, this.clock())
      ? { ...p, native: { ...p.native, revoke: null } } : p) });
    return this.tick(input, gate);
  }
  dispose() { this.disposed = true; }
}
