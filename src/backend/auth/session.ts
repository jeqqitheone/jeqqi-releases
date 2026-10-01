import {
  createSessionRecord,
  deleteSessionRecord,
  getSessionRecord,
  updateSessionExpiry,
} from "../database/auth-queries.ts";
import type { StudioKareSession, StudioKareUser } from "../../shared/auth-types.ts";

const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const SESSION_ROTATION_MS = 15 * 24 * 60 * 60 * 1000; // 15 days

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function hashToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(token));
  return bytesToHex(new Uint8Array(hash));
}

export function generateId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function createUserSession(
  userId: string,
): Promise<{ token: string; session: StudioKareSession }> {
  const token = generateToken();
  const sessionId = await hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);

  await createSessionRecord(sessionId, userId, expiresAt);

  return {
    token,
    session: { id: sessionId, userId, expiresAt },
  };
}

export interface ValidateResult {
  session: StudioKareSession;
  user: StudioKareUser;
  rotated: boolean;
}

export async function validateSession(token: string): Promise<ValidateResult | null> {
  const sessionId = await hashToken(token);
  const result = await getSessionRecord(sessionId);

  if (!result) return null;

  const { session, user } = result;
  const now = new Date();

  if (session.expiresAt <= now) {
    await deleteSessionRecord(sessionId);
    return null;
  }

  // Rotate if past the halfway point
  const timeRemaining = session.expiresAt.getTime() - now.getTime();
  if (timeRemaining < SESSION_ROTATION_MS) {
    const newExpiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
    await updateSessionExpiry(sessionId, newExpiresAt);
    session.expiresAt = newExpiresAt;
    return { session, user, rotated: true };
  }

  return { session, user, rotated: false };
}

export async function invalidateSession(token: string): Promise<void> {
  const sessionId = await hashToken(token);
  await deleteSessionRecord(sessionId);
}
