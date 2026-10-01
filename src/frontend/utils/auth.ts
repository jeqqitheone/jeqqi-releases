import type { StudioKareUser } from "../../shared/auth-types.ts";

declare global {
  interface Window {
    __STUDIOKARE_USER__?: StudioKareUser | null;
  }
}

export function getAuthUser(): StudioKareUser | null {
  return window.__STUDIOKARE_USER__ ?? null;
}

export async function getOnlineAuthStatus(): Promise<{ emailConfigured: boolean }> {
  try {
    const response = await fetch("/auth/status");
    if (!response.ok) return { emailConfigured: false };
    return await response.json();
  } catch {
    return { emailConfigured: false };
  }
}

export async function requestMagicLink(
  email: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch("/auth/magic-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    if (!response.ok) {
      const data = await response.json();
      return { success: false, error: data.error || "Failed to send magic link" };
    }
    return { success: true };
  } catch {
    return { success: false, error: "Network error" };
  }
}

export async function logout(): Promise<void> {
  await fetch("/auth/logout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  window.location.reload();
}

export async function requestEmailChange(
  newEmail: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch("/auth/change-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: newEmail }),
    });
    if (!response.ok) {
      const data = await response.json();
      return { success: false, error: data.error || "Failed to send confirmation" };
    }
    return { success: true };
  } catch {
    return { success: false, error: "Network error" };
  }
}

export async function linkAccount(ownerToken: string): Promise<boolean> {
  try {
    const response = await fetch("/auth/link-account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ownerToken }),
    });
    return response.ok;
  } catch {
    return false;
  }
}


