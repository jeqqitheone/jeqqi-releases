const PREFIX = "nudge_shown_";

export function shouldShowNudge(key: string, cooldownMs: number): boolean {
  const last = localStorage.getItem(PREFIX + key);
  if (!last) return true;
  return Date.now() - parseInt(last, 10) > cooldownMs;
}

export function markNudgeShown(key: string): void {
  localStorage.setItem(PREFIX + key, String(Date.now()));
}


