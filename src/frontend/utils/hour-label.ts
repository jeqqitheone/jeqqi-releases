export const hourLabel = (hour: number): string => String(hour % 12 || 12) + " " + (hour < 12 ? "AM" : "PM");
