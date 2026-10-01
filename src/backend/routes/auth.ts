import { Hono } from "npm:hono";
import { createMagicLinkToken, verifyMagicLinkToken, createEmailChangeToken, verifyEmailChangeToken } from "../auth/magic-link.ts";
import { createUserSession, invalidateSession } from "../auth/session.ts";
import { buildSessionCookie, clearSessionCookie } from "../auth/middleware.ts";
import { getUserByEmail, linkOwnerToken } from "../database/auth-queries.ts";
import { emailDeliveryConfigured, emailService } from "../auth/email.ts";

const authApp = new Hono();

authApp.get("/status", (c) => c.json({ emailConfigured: emailDeliveryConfigured }));

// CSRF protection for POST routes: require JSON content type
authApp.use("/*", async (c, next) => {
  if (c.req.method === "POST") {
    const contentType = c.req.header("Content-Type");
    if (!contentType?.includes("application/json")) {
      return c.json({ error: "Content-Type must be application/json" }, 400);
    }
  }
  return next();
});

// POST /magic-link — request a magic link
authApp.post("/magic-link", async (c) => {
  if (!emailDeliveryConfigured) {
    return c.json({ error: "Online sign-in is not configured in this deployment" }, 503);
  }
  const { email } = await c.req.json();

  if (!email || typeof email !== "string") {
    return c.json({ error: "Email is required" }, 400);
  }

  const trimmedEmail = email.trim().toLowerCase();
  if (!trimmedEmail.includes("@")) {
    return c.json({ error: "Invalid email" }, 400);
  }

  const { token } = await createMagicLinkToken(trimmedEmail);

  const url = new URL(c.req.url);
  const magicLinkUrl = `${url.origin}/auth/magic-link/${token}`;

  await emailService.sendMagicLink(trimmedEmail, magicLinkUrl);

  return c.json({ success: true });
});

// GET /magic-link/:token — verify and authenticate
authApp.get("/magic-link/:token", async (c) => {
  const token = c.req.param("token");
  const result = await verifyMagicLinkToken(token);

  if (!result) {
    return c.html(
      `<html><body style="font-family: sans-serif; text-align: center; padding: 40px;">
        <h2>Invalid or expired link</h2>
        <p>This magic link has expired or has already been used.</p>
        <a href="/">Go back to Third Timer</a>
      </body></html>`,
      400,
    );
  }

  const { token: sessionToken } = await createUserSession(result.userId);
  const cookie = buildSessionCookie(sessionToken);

  return new Response(null, {
    status: 302,
    headers: {
      Location: "/",
      "Set-Cookie": cookie,
    },
  });
});

// POST /logout
authApp.post("/logout", async (c) => {
  const sessionToken = c.get("sessionToken");

  if (sessionToken) {
    await invalidateSession(sessionToken);
  }

  clearSessionCookie(c);
  return c.json({ success: true });
});

// POST /link-account — link an ownerToken to the authenticated user
authApp.post("/link-account", async (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: "Not authenticated" }, 401);
  }

  const { ownerToken } = await c.req.json();
  if (!ownerToken || typeof ownerToken !== "string") {
    return c.json({ error: "ownerToken is required" }, 400);
  }

  await linkOwnerToken(ownerToken, user.id);
  return c.json({ success: true });
});

// POST /change-email — authenticated; sends a confirmation link to the new address
authApp.post("/change-email", async (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: "Not authenticated" }, 401);
  }

  const { email } = await c.req.json();
  if (!email || typeof email !== "string") {
    return c.json({ error: "Email is required" }, 400);
  }

  const newEmail = email.trim().toLowerCase();
  if (!newEmail.includes("@")) {
    return c.json({ error: "Invalid email" }, 400);
  }

  if (newEmail === user.email) {
    return c.json({ error: "That is already your email address" }, 400);
  }

  const existing = await getUserByEmail(newEmail);
  if (existing) {
    return c.json({ error: "That email is already in use" }, 400);
  }

  const { token } = await createEmailChangeToken(user.id, newEmail);
  const url = new URL(c.req.url);
  const changeUrl = `${url.origin}/auth/change-email/${token}`;

  await emailService.sendChangeEmailLink(newEmail, changeUrl);

  return c.json({ success: true });
});

// GET /change-email/:token — verify and update email
authApp.get("/change-email/:token", async (c) => {
  const token = c.req.param("token");
  const result = await verifyEmailChangeToken(token);

  if (!result) {
    return c.html(
      `<html><body style="font-family: sans-serif; text-align: center; padding: 40px;">
        <h2>Invalid or expired link</h2>
        <p>This email change link has expired or has already been used.</p>
        <a href="/">Go back to Third Timer</a>
      </body></html>`,
      400,
    );
  }

  return new Response(null, {
    status: 302,
    headers: { Location: "/?email_changed=1" },
  });
});

// GET /me — return current user or null
authApp.get("/me", async (c) => {
  const user = c.get("user");
  return c.json({ user: user || null });
});

export default authApp;
