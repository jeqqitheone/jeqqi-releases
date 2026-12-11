import { loadSchoolStore, schoolProtectionPending } from "./school-youtube.ts";

export async function endSchoolAccessBeforeDataChange(): Promise<void> {
  const store = loadSchoolStore();
  if (store.activeId === null && !store.history.some(pass => schoolProtectionPending(pass, Date.now()))) return;
  throw new Error("Legacy School access is still pending. Owner review is required before replacing data; no Cold Turkey command was sent.");
}
