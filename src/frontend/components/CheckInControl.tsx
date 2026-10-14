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
  return <div className={`check-in-control flex flex-wrap justify-center items-center gap-2 text-sm ${checkedIn ? "check-in-logged" : ""}`} aria-live="polite"><span className="font-semibold">Check-in streak: {currentCheckInStreak(store, date)} days · longest {longestManualStreak(store)}</span><button className="check-in-fire" type="button" onClick={logToday} disabled={checkedIn} aria-label={checkedIn ? "Today Logged" : "Log Today"} title={checkedIn ? "Today Logged" : "Log Today"}><span aria-hidden="true">🔥</span></button></div>;
}
