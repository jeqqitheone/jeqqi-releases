import type { ColdTurkeySettings, ColdTurkeyPolicy, ColdTurkeyReason, ColdTurkeyDecision } from "./cold-turkey-policy.ts";

export type ColdTurkeyCommand = "start" | "stop";
export type ColdTurkeyAction = ColdTurkeyCommand | "grant_delay_break" | "revoke_delay_break";
export const coldTurkeyFlag = (action: ColdTurkeyAction) => ({ start: "-start", stop: "-stop", grant_delay_break: "-start-delay-break", revoke_delay_break: "-stop-delay-break" })[action];
export interface ColdTurkeyDispatch { blockName: string; action: ColdTurkeyAction; args: [string, string] | null }
export interface ColdTurkeyResult { success: boolean; exitCode: number | null; error: string | null; mock: boolean; dispatch?: ColdTurkeyDispatch }
export type ColdTurkeyAdapter = (blockName: string, command: ColdTurkeyAction) => Promise<ColdTurkeyResult>;
export interface ColdTurkeyStatus {
  desired: ColdTurkeyPolicy; reason: ColdTurkeyReason; blockName: string | null; lastCommand: ColdTurkeyCommand | null;
  result: ColdTurkeyResult | null; syncedAt: number | null; busy: boolean;
}

// A command result is a process receipt, never a query of Cold Turkey's external state.
export class ColdTurkeySync {
  status: ColdTurkeyStatus = { desired: "DISABLED", reason: "Integration disabled", blockName: null, lastCommand: null, result: null, syncedAt: null, busy: false };
  private key = "";
  private tail: Promise<void> = Promise.resolve();
  private requested: { blockName: string; command: ColdTurkeyCommand } | null = null;
  constructor(private adapter: ColdTurkeyAdapter, private changed: (status: ColdTurkeyStatus) => void = () => {}) {}
  private publish(patch: Partial<ColdTurkeyStatus>) {
    if (Object.entries(patch).every(([key, value]) => this.status[key as keyof ColdTurkeyStatus] === value)) return;
    this.status = { ...this.status, ...patch }; this.changed(this.status);
  }
  reconcile(settings: ColdTurkeySettings, { policy: desired, reason }: ColdTurkeyDecision, force = false): Promise<void> {
    this.publish({ desired, reason });
    const key = JSON.stringify([settings, desired]);
    if (!force && key === this.key) return this.tail;
    this.key = key;
    if (desired === "DISABLED") {
      const previous = this.requested;
      return previous?.command === "start" ? this.request(previous.blockName, "stop") : this.tail;
    }
    return this.request(settings.blockName, desired === "BLOCK" ? "start" : "stop");
  }
  request(blockName: string, command: ColdTurkeyCommand): Promise<void> {
    this.requested = { blockName, command };
    this.tail = this.tail.then(async () => {
      this.publish({ blockName, lastCommand: command, result: null, busy: true });
      let result: ColdTurkeyResult;
      try { result = await this.adapter(blockName, command); }
      catch { result = { success: false, exitCode: null, error: "unavailable", mock: false }; }
      this.publish({ result, syncedAt: Date.now(), busy: false });
    });
    return this.tail;
  }
}
