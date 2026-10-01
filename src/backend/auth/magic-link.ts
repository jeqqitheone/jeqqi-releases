import {
  createMagicLinkRecord,
  createUser,
  deleteMagicLinkRecord,
  getMagicLinkRecord,
  getUserByEmail,
  updateUserEmail,
} from "../database/auth-queries.ts";
import { generateId, generateToken, hashToken } from "./session.ts";

const MAGIC_LINK_TTL_MS = 15 * 60 * 1000; // 15 minutes

export interface MagicLinkResult {
  token: string;
  email: string;
}

export async function createMagicLinkToken(email: string): Promise<MagicLinkResult> {
  const token = generateToken();
  const hashedId = await hashToken(token);
  const expiresAt = new Date(Date.now() + MAGIC_LINK_TTL_MS);

  await createMagicLinkRecord(hashedId, email, expiresAt);

  return { token, email };
}

export interface VerifyMagicLinkResult {
  userId: string;
  email: string;
  isNewUser: boolean;
}

export async function createEmailChangeToken(userId: string, newEmail: string): Promise<{ token: string }> {
  const token = generateToken();
  const hashedId = await hashToken(token);
  const expiresAt = new Date(Date.now() + MAGIC_LINK_TTL_MS);
  await createMagicLinkRecord(hashedId, newEmail, expiresAt, userId);
  return { token };
}

export interface VerifyEmailChangeResult {
  userId: string;
  newEmail: string;
}

export async function verifyEmailChangeToken(token: string): Promise<VerifyEmailChangeResult | null> {
  const hashedId = await hashToken(token);
  const link = await getMagicLinkRecord(hashedId);

  if (!link) return null;
  // Reject login tokens used on the email-change route
  if (link.userId === null) return null;

  // Delete immediately (single-use)
  await deleteMagicLinkRecord(hashedId);

  // Check expiry
  if (link.expiresAt <= new Date()) return null;

  await updateUserEmail(link.userId, link.email);
  return { userId: link.userId, newEmail: link.email };
}

export async function verifyMagicLinkToken(token: string): Promise<VerifyMagicLinkResult | null> {
  const hashedId = await hashToken(token);
  const link = await getMagicLinkRecord(hashedId);

  if (!link) return null;
  // Reject email-change tokens used on the login route
  if (link.userId !== null) return null;

  // Delete immediately (single-use)
  await deleteMagicLinkRecord(hashedId);

  // Check expiry
  if (link.expiresAt <= new Date()) return null;

  // Find or create user
  const existingUser = await getUserByEmail(link.email);
  if (existingUser) {
    return { userId: existingUser.id, email: existingUser.email, isNewUser: false };
  }

  const userId = generateId();
  await createUser(userId, link.email);
  return { userId, email: link.email, isNewUser: true };
}
