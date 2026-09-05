import rateLimit, { ipKeyGenerator, type Options } from "express-rate-limit";
import { sendResponse } from "@/server/utils/ApiResponse";
import { isProd } from "@/config/env";

/**
 * IP-keyed rate limiters.
 *
 * These depend on `trust proxy` being set correctly in app.ts — without it every
 * request appears to come from the reverse proxy and all callers share a single
 * bucket, so one visitor can lock out everyone.
 *
 * Limits are relaxed outside production so local testing isn't throttled.
 */

const limitFor = (prod: number, dev: number) => (isProd ? prod : dev);

const reject = (message: string): Partial<Options> => ({
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    sendResponse(res, { statusCode: 429, message, data: null });
  },
});

/**
 * Public-facing forms that are spam/abuse targets (contact, volunteer signup,
 * application submissions, in-kind donation offers).
 */
export const publicSubmitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: limitFor(5, 1000),
  ...reject("Too many submissions. Please try again later."),
});

/**
 * Credential endpoints — login and the 2FA code check.
 *
 * The per-account lockout in the login controller stops an attacker grinding ONE
 * account. It does nothing against credential stuffing, where each attempt uses
 * a different email and no single account ever trips its counter. This is the
 * control that covers that case, so it keys on IP rather than on the account.
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: limitFor(10, 1000),
  skipSuccessfulRequests: true, // only failed attempts count toward the limit
  ...reject("Too many login attempts. Please try again in a few minutes."),
});

/**
 * Account creation. Tighter than a normal form: each success writes a user row
 * and sends an email, so this is both a spam vector and a cost vector.
 */
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: limitFor(5, 1000),
  ...reject("Too many accounts created from this address. Try again later."),
});

/**
 * OTP verification. A 6-digit code is only 1,000,000 possibilities; the
 * per-user attempt counter clears on resend, so without an IP limit an attacker
 * can loop resend→guess indefinitely.
 */
export const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: limitFor(10, 1000),
  ...reject("Too many verification attempts. Please try again later."),
});

/**
 * Password reset request/confirm and invite acceptance. Emails go out on
 * request, so this doubles as protection against using the app as a mail relay.
 */
export const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: limitFor(5, 1000),
  ...reject("Too many password reset requests. Please try again later."),
});

/**
 * Token refresh. Legitimate clients refresh roughly every 15 minutes, so this
 * is generous — it exists only to stop a loop hammering the endpoint.
 *
 * Keyed by user id when a session cookie is present, so that many users behind
 * one corporate NAT don't share a bucket. Falls back to IP for anonymous
 * callers; ipKeyGenerator normalises IPv6 into a /64 subnet.
 */
export const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: limitFor(30, 1000),
  keyGenerator: (req) => {
    const token = req.cookies?.refreshToken;
    return typeof token === "string" && token.length > 0
      ? `rt:${token.slice(-24)}` // stable per session, never the whole token
      : ipKeyGenerator(req.ip ?? "");
  },
  ...reject("Too many refresh attempts. Please sign in again."),
});
