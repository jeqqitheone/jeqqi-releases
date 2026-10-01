import type { ProductivityStore } from "./productivity.ts";

export function exportFocusCsv(store: ProductivityStore): void {
  const download = (content: string, name: string, type: string) => { const url = URL.createObjectURL(new Blob([content], { type })); const link = document.createElement("a"); link.href = url; link.download = name; link.click(); URL.revokeObjectURL(url); };
  const exportCsv = () => { const rows = ["task,title,category,startedAt,endedAt,minutes", ...store.segments.map((segment) => { const task = store.tasks.find((item) => item.id === segment.taskId); const minutes = (Date.parse(segment.endedAt) - Date.parse(segment.startedAt)) / 60000; return [segment.taskId ?? "", task?.title ?? "No task", task?.category ?? "", segment.startedAt, segment.endedAt, minutes.toFixed(2)].map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","); })]; download(rows.join("\n"), "thirdtimer-focus.csv", "text/csv"); };
  exportCsv();
}
