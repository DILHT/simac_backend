import type { Response } from "express";
import { env, isProd } from "@/config/env";
import { expiresInToMs } from "@/server/utils/jwt";

/**
 * Centralized cookie management for auth.
 *
 * All auth flows (login, refresh, logout) MUST use these helpers.
 * Never call res.cookie(...) directly in controllers — config is finicky
 * and getting it wrong silently breaks cross-origin auth.
 */

const ACCESS_COOKIE = "accessToken";
const REFRESH_COOKIE = "refreshToken";

// Derived from the JWT expiry env vars, not duplicated — hardcoding them let a
// changed env var silently desync the cookie from the token it carries.
const ACCESS_MAX_AGE_MS = expiresInToMs(env.JWT_ACCESS_EXPIRES_IN);
const REFRESH_MAX_AGE_MS = expiresInToMs(env.JWT_REFRESH_EXPIRES_IN);

/**
 * Base cookie options applied to BOTH access and refresh cookies.
 *
 *   httpOnly: true            → invisible to JS (XSS defense)
 *   secure: prod only         → required for sameSite: "none"
 *   sameSite: "none" in prod  → cross-origin (Netlify ↔ backend) needs this
 *   sameSite: "lax" in dev    → http://localhost can't use "none" + "secure: false"
 */
const baseOptions = () => ({
  httpOnly: true,
  secure: isProd,
  sameSite: (isProd ? "none" : "lax") as "none" | "lax",
  path: "/",
});

/**
 * Set both access and refresh cookies on the response.
 * Call after successful login, signup verification, or token refresh.
 */
export const setAuthCookies = (
  res: Response,
  accessToken: string,
  refreshToken: string,
): void => {
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...baseOptions(),
    maxAge: ACCESS_MAX_AGE_MS,
  });
  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...baseOptions(),
    maxAge: REFRESH_MAX_AGE_MS,
    // The refresh cookie is only sent to /auth/refresh — limits exposure.
    // (Browser will send it on /auth/* requests because path="/auth")
    path: "/api/v1/auth",
  });
};

/**
 * Clear both cookies. Call on logout.
 * Must match the original cookie's path exactly, or browser keeps it.
 */
export const clearAuthCookies = (res: Response): void => {
  res.clearCookie(ACCESS_COOKIE, baseOptions());
  res.clearCookie(REFRESH_COOKIE, {
    ...baseOptions(),
    path: "/api/v1/auth",
  });
};

// ─── Pending 2FA cookie ──────────────────────────────────────────
const PENDING_2FA_COOKIE = "pending2fa";
const PENDING_2FA_MAX_AGE_MS = 10 * 60 * 1000; // 10 min — matches OTP expiry

export const setPending2FACookie = (res: Response, token: string): void => {
  res.cookie(PENDING_2FA_COOKIE, token, {
    ...baseOptions(),
    maxAge: PENDING_2FA_MAX_AGE_MS,
    path: "/api/v1/auth",
  });
};

export const clearPending2FACookie = (res: Response): void => {
  res.clearCookie(PENDING_2FA_COOKIE, { ...baseOptions(), path: "/api/v1/auth" });
};

/**
 * Read token names — exported so middleware can pull from req.cookies cleanly.
 */
export const COOKIE_NAMES = {
  ACCESS: ACCESS_COOKIE,
  REFRESH: REFRESH_COOKIE,
} as const;

export const PENDING_2FA_COOKIE_NAME = PENDING_2FA_COOKIE;