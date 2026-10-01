import type { AppearanceMode } from "../../shared/types.ts";

export function applyAppearance(appearance: AppearanceMode): void {
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  const dark = appearance === "dark" || (appearance === "system" && prefersDark);
  document.documentElement.classList.toggle("thirdtimer-dark", dark);
}
