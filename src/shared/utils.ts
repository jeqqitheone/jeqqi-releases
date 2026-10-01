/**
 * Formats seconds into a time string (HH:MM:SS or MM:SS)
 * @param {number} seconds - The number of seconds to format
 * @returns {string} Formatted time string
 */
export function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${secs
      .toString()
      .padStart(2, "0")}`;
  }
  return `${minutes.toString()}:${secs.toString().padStart(2, "0")}`;
}

/**
 * Formats minutes into a human-readable duration string
 * @param {number} minutes - The number of minutes to format
 * @returns {string} Formatted duration string (e.g., "30s", "5m", "2h 30m")
 */
export function formatMinutes(minutes: number): string {
  const sign = minutes < 0 ? "-" : "";
  const absoluteMinutes = Math.abs(minutes);
  if (absoluteMinutes < 1) return `${sign}${Math.round(absoluteMinutes * 60)}s`;
  if (absoluteMinutes < 60) return `${sign}${Math.round(absoluteMinutes)}m`;
  const hours = Math.floor(absoluteMinutes / 60);
  const mins = Math.round(absoluteMinutes % 60);
  return `${sign}${hours}h ${mins}m`;
}

export function relativeDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "today";
  if (diffDays === 1) return "yesterday";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatTaskDate(value: string, expanded = false): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return date.toLocaleDateString("en-US", expanded
    ? { month: "long", day: "numeric", year: "numeric" }
    : { month: "2-digit", day: "2-digit", year: "numeric" });
}

export function formatTaskTime(value: string): string {
  const [hours, minutes] = value.split(":").map(Number);
  const date = new Date(2000, 0, 1, hours, minutes);
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function taskDeadlineTimestamp(dueDate: string, dueTime: string | null): number {
  return new Date(`${dueDate}T${dueTime || "23:59"}`).getTime();
}
