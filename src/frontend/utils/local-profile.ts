const PROFILE_KEY = "thirdtimer_local_profile_v1";

export interface LocalProfile {
  google?: import("./integrations.ts").GoogleIdentity | null;
  id: string;
  displayName: string;
  createdAt: string;
}

export function getLocalProfile(): LocalProfile {
  const stored = localStorage.getItem(PROFILE_KEY);
  if (stored) {
    try {
      const profile = JSON.parse(stored) as LocalProfile;
      if (profile.id && profile.createdAt) return profile;
    } catch {
      // Recreate malformed local profile data.
    }
  }
  const profile: LocalProfile = {
    id: crypto.randomUUID(),
    displayName: "",
    createdAt: new Date().toISOString(),
  };
  saveLocalProfile(profile);
  return profile;
}

export function saveLocalProfile(profile: LocalProfile): void {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export const LOCAL_PROFILE_KEY = PROFILE_KEY;

