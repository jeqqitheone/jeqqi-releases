import { createMiddleware } from "npm:hono/factory";
import { getCookie, setCookie, deleteCookie } from "npm:hono/cookie";
import { validateSession } from "./session.ts";

const COOKIE_NAME = "studiokare_session";
const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

export const authMiddleware = createMiddleware(async (c, next) => {
  const token = getCookie(c, COOKIE_NAME);

  if (!token) {
    c.set("user", null);
    c.set("sessionToken", null);
    return next();
  }

  const result = await validateSession(token);

  if (!result) {
    deleteCookie(c, COOKIE_NAME, { path: "/" });
    c.set("user", null);
    c.set("sessionToken", null);
    return next();
  }

  c.set("user", result.user);
  c.set("sessionToken", token);

  if (result.rotated) {
    setCookie(c, COOKIE_NAME, token, {
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
      maxAge: THIRTY_DAYS_SECONDS,
    });
  }

  return next();
});

export function buildSessionCookie(token: string): string {
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${THIRTY_DAYS_SECONDS}`;
}

export function clearSessionCookie(c: any): void {
  deleteCookie(c, COOKIE_NAME, { path: "/" });
}

export { COOKIE_NAME };
