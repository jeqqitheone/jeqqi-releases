import type { GroupMemberState, TimerEventLog } from "../../shared/types.ts";
import { getAuthUser } from "./auth.ts";
import { getUserId } from "./user-id.ts";
import { addPassphrase, removePassphrase } from "./passphrase.ts";

export async function fetchGroupMembers(passphrase: string, excludeUserId?: string): Promise<{ members: GroupMemberState[]; recentEvents: TimerEventLog[] }> {
  const id = excludeUserId ?? getUserId();
  const response = await fetch(`/api/group/${encodeURIComponent(passphrase)}?excludeUserId=${encodeURIComponent(id)}`);
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  const data = await response.json();
  return { members: data.members, recentEvents: data.recentEvents ?? [] };
}

export async function joinGroup(passphrase: string): Promise<boolean> {
  try {
    const authUser = getAuthUser();
    const url = authUser
      ? `/api/me/groups/${encodeURIComponent(passphrase)}/join`
      : `/api/groups/${encodeURIComponent(passphrase)}/join`;
    const body: Record<string, string> = {};
    if (!authUser) body.userId = getUserId();
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) return false;
    addPassphrase(passphrase);
    return true;
  } catch {
    return false;
  }
}

export async function leaveGroup(passphrase: string): Promise<boolean> {
  try {
    const authUser = getAuthUser();
    const url = authUser
      ? `/api/me/groups/${encodeURIComponent(passphrase)}/leave`
      : `/api/groups/${encodeURIComponent(passphrase)}/leave`;
    const body: Record<string, string> = {};
    if (!authUser) body.userId = getUserId();
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) return false;
    removePassphrase(passphrase);
    return true;
  } catch {
    return false;
  }
}


