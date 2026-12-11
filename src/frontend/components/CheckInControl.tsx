import {StreakProgress} from './Achievements.tsx';
import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */

import type React from "react";
import { hasCheckedInToday, logCheckIn, longestManualStreak, currentCheckInStreak, saveProductivity, type ProductivityStore } from "../utils/productivity.ts";
import { presentEvent } from "../utils/presentation-events.ts";

interface CheckInControlProps {
  store: ProductivityStore;
  setStore: React.Dispatch<React.SetStateAction<ProductivityStore>>;
  now?: number;
}

export function CheckInControl({ store, setStore, now = Date.now() }: CheckInControlProps) {
  const date = new Date(now);
  const checkedIn = hasCheckedInToday(store, date);
  const logToday = () => {
    setStore(previous => {
    const next = logCheckIn(previous, date);
    saveProductivity(next);
    next.checkInDates.length > previous.checkInDates.length && void presentEvent("streakLogged", `check-in:${date.toDateString()}`);
    return next;
    });
  };
  // TODO: human review of the check-in copy supplied in the specification.
  return <div className={`check-in-control ${checkedIn ? "check-in-logged" : ""}`} aria-label="Check-in streak" aria-live="polite" data-layout-id={layoutEditingBuild ? "check-in-contro-check-in-streak-855ee0" : undefined}><button className="check-in-fire" type="button" onClick={logToday} disabled={checkedIn} aria-label={checkedIn ? "Today Logged" : "Log Today"} title={checkedIn ? "Today Logged" : "Log Today"} data-layout-id={layoutEditingBuild ? "check-in-contro-check-in-fire-a19339" : undefined}><span aria-hidden="true" data-layout-id={layoutEditingBuild ? "check-in-contro-6e1c3d" : undefined}>🔥</span></button><span className="streak-current" data-layout-id={layoutEditingBuild ? "check-in-contro-streak-current-9f8f2d" : undefined}>Current: {currentCheckInStreak(store, date)} days</span><span className="streak-longest" data-layout-id={layoutEditingBuild ? "check-in-contro-streak-longest-66b0f1" : undefined}>Longest: {longestManualStreak(store)}</span><StreakProgress store={store} now={now}/></div>;
}
