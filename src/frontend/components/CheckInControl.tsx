/** @jsxImportSource react */

import type React from "react";
import { hasCheckedInToday, logCheckIn, longestManualStreak, manualStreakLength, saveProductivity, type ProductivityStore } from "../utils/productivity.ts";
import { Button } from "./Button.tsx";

interface CheckInControlProps {
  store: ProductivityStore;
  setStore: React.Dispatch<React.SetStateAction<ProductivityStore>>;
  now?: number;
}

export function CheckInControl({ store, setStore, now = Date.now() }: CheckInControlProps) {
  const date = new Date(now);
  const checkedIn = hasCheckedInToday(store, date);
  const logToday = () => setStore(previous => {
    const next = logCheckIn(previous, date);
    saveProductivity(next);
    return next;
  });
  // TODO: human review of the check-in copy supplied in the specification.
  return <div className="flex flex-wrap justify-center items-center gap-2 text-sm" aria-live="polite"><span className="font-semibold">Check-in streak: {manualStreakLength(store, date)} days · longest {longestManualStreak(store)}</span><Button type="button" size="sm" onClick={logToday} disabled={checkedIn}>{checkedIn ? "Today Logged" : "Log Today"}</Button></div>;
}
