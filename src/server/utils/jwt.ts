import jwt, {type SignOptions,type JwtPayload } from "jsonwebtoken";
import crypto from "node:crypto";
import { env } from "@/config/env";


/**
 * JWT utility.
 *
 * Two token types with separate secrets:
 *   - Access (short-lived, 15m): authenticates API requests
 *   - Refresh (long-lived, 7d): renews access tokens
 *
 * Every verify function returns null on failure (never throws).
 * Callers decide how to respond (usually 401).
 */

// ─────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────

export type AccessTokenPayload = {
  sub: string; // userId
  role: string;
  type: "access";
};

export type RefreshTokenPayload = {
  sub: string; // userId
  jti: string; // unique token id (matches an entry in user.refreshTokens[])
  type: "refresh";
};

// ─────────────────────────────────────────────────────────────────
// Sign
// ─────────────────────────────────────────────────────────────────

export const signAccessToken = (userId: string, role: string): string => {
  const payload: AccessTokenPayload = { sub: userId, role, type: "access" };
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"],
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, options);
};

export const signRefreshToken = (
  userId: string,
): { token: string; jti: string; expiresAt: Date } => {
  // jti = a unique id we can later match against user.refreshTokens[].tokenHash
  // Using crypto.randomUUID() ensures collision-free across all users.
  const jti = crypto.randomUUID();
  const payload: RefreshTokenPayload = { sub: userId, jti, type: "refresh" };
  const options: SignOptions = {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions["expiresIn"],
  };
  const token = jwt.sign(payload, env.JWT_REFRESH_SECRET, options);

  // Compute the expiry as a Date for storing in user.refreshTokens[].expiresAt
  const expiresAt = parseExpiryToDate(env.JWT_REFRESH_EXPIRES_IN);

  return { token, jti, expiresAt };
};

// ─────────────────────────────────────────────────────────────────
// Verify
// ─────────────────────────────────────────────────────────────────

export const verifyAccessToken = (
  token: string,
): AccessTokenPayload | null => {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload &
      AccessTokenPayload;
    if (decoded.type !== "access") return null;
    return decoded;
  } catch {
    return null;
  }
};


export const verifyRefreshToken = (
  token: string,
): RefreshTokenPayload | null => {
  try {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as JwtPayload &
      RefreshTokenPayload;
    if (decoded.type !== "refresh") return null;
    return decoded;
  } catch {
    return null;
  }
};

// ─── Pending 2FA token (short-lived, proves password step passed) ──

export type Pending2FATokenPayload = {
  sub: string;
  type: "2fa_pending";
};

export const signPending2FAToken = (userId: string): string =>
  jwt.sign(
    { sub: userId, type: "2fa_pending" } satisfies Pending2FATokenPayload,
    env.JWT_ACCESS_SECRET,
    { expiresIn: "10m" },
  );

export const verifyPending2FAToken = (
  token: string,
): Pending2FATokenPayload | null => {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload &
      Pending2FATokenPayload;
    if (decoded.type !== "2fa_pending") return null;
    return decoded;
  } catch {
    return null;
  }
};


// ─────────────────────────────────────────────────────────────────
// Hashing for refresh tokens stored in DB
// ─────────────────────────────────────────────────────────────────

/**
 * Hash a refresh token before storing in user.refreshTokens[].tokenHash.
 *
 * We use SHA-256 (not bcrypt) because:
 *   - Refresh tokens are already high-entropy random strings (not user-chosen)
 *   - We need fast lookup on every /refresh call (bcrypt would be 80ms/check)
 *   - SHA-256 of a 256-bit random input is irreversible in practice
 */
export const hashToken = (token: string): string => {
  return crypto.createHash("sha256").update(token).digest("hex");
};


// ─────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────

/** "7d" / "15m" / "30s" → ms. Exported so cookie lifetimes derive from the same env values. */
export const expiresInToMs = (expiry: string): number => {
  const match = /^(\d+)([smhd])$/.exec(expiry);
  if (!match) {
    throw new Error(`Invalid expiry format: ${expiry}. Use e.g. "7d", "15m"`);
  }
  const [, amount, unit] = match;
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return Number(amount) * multipliers[unit];
};

/**
 * Convert "7d" / "15m" / "30s" style strings to a future Date.
 * jsonwebtoken accepts these strings for expiresIn, but we also need
 * the actual Date to store alongside the refresh token in DB.
 */
const parseExpiryToDate = (expiry: string): Date =>
  new Date(Date.now() + expiresInToMs(expiry));