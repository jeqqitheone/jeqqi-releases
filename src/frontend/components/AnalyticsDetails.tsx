import type { ReactNode } from "react";
import { usePersonalization } from "../hooks/usePersonalization.ts";
import { loadPersonalization, savePersonalization } from "../utils/personalization.ts";

export function AnalyticsDetails({ id, label, children, initialOpen = false }: { id: string; label: string; children: ReactNode; initialOpen?: boolean }) {
  const state = usePersonalization();
  const open = !(state.collapsed[id] ?? !initialOpen);
  return <details className="analytics-details" open={open} onToggle={event => {
    const collapsed = !event.currentTarget.open, latest = loadPersonalization();
    if ((latest.collapsed[id] ?? !initialOpen) === collapsed) return;
    savePersonalization({ ...latest, collapsed: { ...latest.collapsed, [id]: collapsed } });
  }}><summary>{label}</summary>{children}</details>;
}
