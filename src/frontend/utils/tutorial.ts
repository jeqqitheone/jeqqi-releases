export interface TutorialStep { id: string; title: string; text: string; target: string; fallback?: string }

// TODO: human review of the tutorial copy supplied in the specification.
export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  { id: "check-in", title: "Check-in / Streak", target: ".check-in-fire", text: "Log your daily check-in here to build your streak." },
  { id: "session", title: "Timer / Session", target: ".timer-card", text: "Start a session here. J.E.Q.Q.I. tracks focused Work separately from Break, Away and Pause." },
  { id: "ratio", title: "Work:Break ratio", target: ".ratio-card", text: "This controls how quickly you earn Break Wallet time. For example, 1/4 earns 1 minute of break for every 4 minutes of focused Work." },
  { id: "wallet", title: "Break Wallet / Debt", target: ".break-wallet", text: "Focused Work earns break time. Using more than you have creates Break Debt, which future Work repays." },
  { id: "tasks", title: "Tasks / Active Task", target: ".task-browser", text: "Create tasks, choose what you're working on and track focused time against estimates." },
  { id: "planning", title: "Due / Projected / Margin / Expected Effort", target: ".active-task-panel", fallback: ".task-browser", text: "J.E.Q.Q.I. compares your focused time, estimate and deadline to show whether you're on track." },
  { id: "filter-sort", title: "Filter / Sort", target: ".task-browser-controls", text: "Filter and combine sort rules to surface the tasks you need." },
  { id: "adjust-time", title: "Adjust Time", target: ".session-stats-actions .manual-accounting-control", text: "Correct tracked Work, Break or wallet history when something was recorded incorrectly." },
  { id: "analytics-history", title: "Analytics / History", target: ".productivity-nav", text: "Analytics shows patterns in your Work, Breaks, debt and tasks. History and Timeline let you inspect what happened." },
  { id: "focus", title: "Focus Mode", target: ".main-focus-control", text: "Focus Mode removes most dashboard clutter and keeps your timer and current task front and center." },
  { id: "settings", title: "Settings / Personalization / Backup", target: ".header-settings", text: "Customize J.E.Q.Q.I., configure notifications and integrations, and manage backups here." },
];

export const TUTORIAL_PREFERENCE = "jeqqi_tutorial_v1";
export function saveTutorialPreference(status: "completed" | "skipped") {
  localStorage.setItem(TUTORIAL_PREFERENCE, JSON.stringify({ version: 1, status, recordedAt: new Date().toISOString() }));
}

interface Rect { left: number; top: number; right: number; bottom: number }
interface Size { width: number; height: number }
export function tutorialWidth(target: Rect, viewport: Size) {
  return Math.min(320, viewport.width - 16, Math.max(200, target.left - 24, viewport.width - target.right - 24));
}

export function tutorialPlacement(target: Rect, popover: Size, viewport: Size) {
  const gap = 12;
  const candidates = [
    { side: "right", space: viewport.width - target.right, need: popover.width, left: target.right + gap, top: target.top },
    { side: "left", space: target.left, need: popover.width, left: target.left - popover.width - gap, top: target.top },
    { side: "bottom", space: viewport.height - target.bottom, need: popover.height, left: target.left, top: target.bottom + gap },
    { side: "top", space: target.top, need: popover.height, left: target.left, top: target.top - popover.height - gap },
  ].sort((a, b) => (b.space - b.need) - (a.space - a.need));
  const best = candidates[0];
  return { side: best.side, left: Math.max(8, Math.min(best.left, viewport.width - popover.width - 8)), top: Math.max(8, Math.min(best.top, viewport.height - popover.height - 8)) };
}

export function revealTutorialTarget(target: HTMLElement) {
  const ancestors: HTMLElement[] = [];
  for (let node: HTMLElement | null = target; node !== null; node = node.parentElement) ancestors.push(node);
  const hidden = ancestors.filter(node => node.hidden);
  hidden.forEach(node => { node.hidden = false; });
  const scrollers = ancestors.filter(node => ["auto", "scroll"].includes(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight);
  const scroll = scrollers.map(node => ({ node, top: node.scrollTop }));
  for (const node of scrollers) {
    const region = node.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    node.scrollTop += Math.max(0, rect.bottom - region.bottom + 6) + Math.min(0, rect.top - region.top - 6);
  }
  return () => { hidden.forEach(node => { node.hidden = true; }); scroll.forEach(({ node, top }) => { node.scrollTop = top; }); };
}

export interface TutorialRequest { id: number; index: number; target?: string }
