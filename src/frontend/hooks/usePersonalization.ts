import { useEffect, useState } from "react";
import {calendarColorVariables} from "../utils/calendar-colors.ts";
import { effectiveTheme, effectiveMotion, foreground, headerThemeVariables, loadPersonalization, subscribePersonalization, themeVariables } from "../utils/personalization.ts";

export function usePersonalization() {
  const [state, setState] = useState(loadPersonalization);
  useEffect(() => {
    const reload = () => setState(loadPersonalization());
    let timer: ReturnType<typeof setTimeout>;
    const midnight = () => { const next = new Date(); next.setHours(24,0,0,0); timer = setTimeout(() => { reload(); midnight(); }, Math.max(1,+next-Date.now())); };
    const unsubscribe = subscribePersonalization(reload); midnight();
    globalThis.addEventListener?.("focus", reload);
    globalThis.window?.addEventListener?.("storage",reload);
    return () => { unsubscribe(); clearTimeout(timer); globalThis.removeEventListener?.("focus",reload); globalThis.window?.removeEventListener?.("storage",reload); };
  }, []);
  return state;
}
export function usePersonalizationAppearance() {
  const state = usePersonalization();
  useEffect(() => {
    const root = document.documentElement;
    const theme = effectiveTheme(state);
    const preference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const apply = () => {
      root.setAttribute?.("data-jeqqi-theme", String(theme.enabled));
      root.setAttribute?.("data-jeqqi-panel", state.panelStyle);
      root.setAttribute?.("data-jeqqi-timer", state.timerSize);
      root.setAttribute?.("data-jeqqi-motion", effectiveMotion(state.motion, preference?.matches ?? false));
      root.style?.setProperty("color-scheme", theme.enabled ? foreground(theme.colors.panel) === "#ffffff" ? "dark" : "light" : "");
      Object.entries({ ...themeVariables(theme.colors), ...headerThemeVariables(theme.colors), ...calendarColorVariables(theme.colors) }).forEach(([key, value]) => root.style?.setProperty(key, value));
    };
    apply(); preference?.addEventListener?.("change", apply);
    return () => preference?.removeEventListener?.("change", apply);
  }, [state]);
  return state;
}
