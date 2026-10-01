const PREFERENCES_KEY = "jeqqi.preferences";

export async function getPreferences(): Promise<Record<string, string>> {
  try {
    const stored = localStorage.getItem(PREFERENCES_KEY);

    if (!stored) {
      return {};
    }

    return JSON.parse(stored) as Record<string, string>;
  } catch (error) {
    console.warn("Failed to load local preferences:", error);
    return {};
  }
}

export async function setPreferences(
  prefs: Record<string, string>,
): Promise<void> {
  try {
    localStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify(prefs),
    );
  } catch (error) {
    console.warn("Failed to save local preferences:", error);
    throw new Error("Failed to save preferences");
  }
}