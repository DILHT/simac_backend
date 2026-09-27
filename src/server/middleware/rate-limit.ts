import rateLimit, { ipKeyGenerator, type Options } from "express-rate-limit";
import { sendResponse } from "@/server/utils/ApiResponse";
import { isProd } from "@/config/env";

/**
 * IP-keyed limiters. These depend on `trust proxy` being set in app.ts —
 * without it every request looks like it came from the proxy and all callers
 * share one bucket.
 */

const limitFor = (prod: number, dev: number) => (isProd ? prod : dev);

const reject = (message: string): Partial<Options> => ({
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    sendResponse(res, { statusCode: 429, message, data: null });
  },
});

/** Public forms: contact, volunteer signup, applications, in-kind offers. */
export const publicSubmitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: limitFor(5, 1000),
  ...reject("Too many submissions. Please try again later."),
});

/** Public event registrations use a separate IP budget from other forms. */
export const eventRegistrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: limitFor(5, 1000),
  ...reject("Too many event registrations. Please try again later."),
});

/**
 * The controller's per-account lockout stops grinding ONE account; it does
 * nothing against credential stuffing, where every attempt uses a different
 * email. Hence keying on IP.
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: limitFor(10, 1000),
  skipSuccessfulRequests: true,
  ...reject("Too many login attempts. Please try again in a few minutes."),
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: limitFor(5, 1000),
  ...reject("Too many accounts created from this address. Try again later."),
});

/**
 * The per-user attempt counter resets on resend, so without this an attacker
 * can loop resend→guess indefinitely against a 6-digit code.
 */
export const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: limitFor(10, 1000),
  ...reject("Too many verification attempts. Please try again later."),
});

/** Also stops the app being used as a mail relay — each request sends email. */
export const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: limitFor(5, 1000),
  ...reject("Too many password reset requests. Please try again later."),
});

/**
 * Keyed per session rather than per IP so users behind one NAT don't share a
 * bucket; legitimate clients refresh about every 15 minutes.
 */
export const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: limitFor(30, 1000),
  keyGenerator: (req) => {
    const token = req.cookies?.refreshToken;
    return typeof token === "string" && token.length > 0
      ? `rt:${token.slice(-24)}`
      : ipKeyGenerator(req.ip ?? "");
  },
  ...reject("Too many refresh attempts. Please sign in again."),
});
