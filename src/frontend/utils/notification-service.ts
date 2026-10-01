export type NotificationKind = "focusCheckpoint" | "goalReached" | "breakThreshold" | "breakDebt" | "deadlineApproaching" | "deadlineCrossed";
const STORAGE_KEY = "thirdtimer_notification_preferences_v1";
export type NotificationPreferences = Record<NotificationKind, boolean>;
export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  focusCheckpoint: true, goalReached: true, breakThreshold: true, breakDebt: true, deadlineApproaching: true, deadlineCrossed: true,
};

export function getNotificationPreferences(): NotificationPreferences {
  try { return { ...DEFAULT_NOTIFICATION_PREFERENCES, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") }; }
  catch { return { ...DEFAULT_NOTIFICATION_PREFERENCES }; }
}

export function setNotificationPreference(kind: NotificationKind, enabled: boolean): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...getNotificationPreferences(), [kind]: enabled }));
}

export interface NotificationService {
  notify(kind: NotificationKind, title: string, body: string): void;
}

export const notificationService: NotificationService = {
  notify(kind, title, body) {
    if (!getNotificationPreferences()[kind]) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    new Notification(title, { body });
  },
};


