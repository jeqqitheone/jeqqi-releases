import { useEffect, useState } from "react";
import { effectiveMotion, foreground, headerThemeVariables, loadPersonalization, subscribePersonalization, themeVariables } from "../utils/personalization.ts";

export function usePersonalization() {
  const [state, setState] = useState(loadPersonalization);
  useEffect(() => subscribePersonalization(() => setState(loadPersonalization())), []);
  return state;
}
export function usePersonalizationAppearance() {
  const state = usePersonalization();
  useEffect(() => {
    const root = document.documentElement;
    const preference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const apply = () => {
      root.setAttribute?.("data-jeqqi-theme", String(state.theme.enabled));
      root.setAttribute?.("data-jeqqi-panel", state.panelStyle);
      root.setAttribute?.("data-jeqqi-timer", state.timerSize);
      root.setAttribute?.("data-jeqqi-motion", effectiveMotion(state.motion, preference?.matches ?? false));
      root.style?.setProperty("color-scheme", state.theme.enabled ? foreground(state.theme.colors.panel) === "#ffffff" ? "dark" : "light" : "");
      Object.entries({ ...themeVariables(state.theme.colors), ...headerThemeVariables(state.theme.colors) }).forEach(([key, value]) => root.style?.setProperty(key, value));
    };
    apply(); preference?.addEventListener?.("change", apply);
    return () => preference?.removeEventListener?.("change", apply);
  }, [state]);
  return state;
}
