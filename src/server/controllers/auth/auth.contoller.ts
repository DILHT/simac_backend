import type { Request, Response } from "express";
import { UserModel } from "@/server/models/user";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
} from "@/server/utils/password";
import {
  signAccessToken,
  signRefreshToken,
  hashToken,
  verifyRefreshToken,
} from "@/server/utils/jwt";
import {
  setAuthCookies,
  clearAuthCookies,
  COOKIE_NAMES,
  
} from "@/server/utils/cookies";
import type {
  RegisterDTO,
  LoginDTO,
} from "@/server/validations/auth";

// ─── Tunables ─────────────────────────────────────────────────────
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MINUTES = 15;

// ─── Register ─────────────────────────────────────────────────────
/**
 * POST /api/v1/auth/register
 * Self-sign-up — always creates `customer` role with status "pending".
 * After Slice 4 (OTP), user must verify email before they can log in.
 */
export const register = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as RegisterDTO;

  // Defense-in-depth password check (zod already validated, but never trust)
  const strength = validatePasswordStrength(body.password);
  if (!strength.ok) {
    throw new ApiError(400, strength.reason ?? "Weak password");
  }

  const existing = await UserModel.findOne({ email: body.email });
  if (existing) {
    // Note: we DO reveal that email is taken at registration (UX > security here).
    // For forgot-password we'll do the opposite.
    throw new ApiError(409, "An account with this email already exists");
  }

  const passwordHash = await hashPassword(body.password);

  const user = await UserModel.create({
    firstName: body.firstName,
    lastName: body.lastName,
    email: body.email,
    password: passwordHash,
    phone: body.phone ?? null,
    role: "customer", // SERVER-ASSIGNED — never trust client
    status: "pending", // becomes "active" after OTP (Slice 4)
    isActive: false,
    emailVerified: false,
    authProvider: "local",
  });

  return sendResponse(res, {
    statusCode: 201,
    message: "Account created. Please verify your email to log in.",
    data: { user: user.toSafeObject() },
  });
});

// ─── Login ────────────────────────────────────────────────────────
/**
 * POST /api/v1/auth/login
 * Email + password → httpOnly cookies (access + refresh).
 * Brute-force protection: 5 failed attempts = 15min lockout.
 */
export const login = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as LoginDTO;

  const user = await UserModel.findOne({ email: body.email }).select(
    "+password +failedLoginAttempts +lockedUntil +refreshTokens",
  );

  // Unified error message for "no such user" and "wrong password" —
  // prevents user enumeration via response differences.
  const INVALID = "Invalid email or password";

  if (!user || !user.password) {
    throw new ApiError(401, INVALID);
  }

  // Lockout check
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const minutes = Math.ceil(
      (user.lockedUntil.getTime() - Date.now()) / 60000,
    );
    throw new ApiError(
      423,
      `Account locked. Try again in ${minutes} minute(s).`,
    );
  }

  // Status checks — uncomment the emailVerified check in Slice 4
  if (user.status === "suspended") {
    throw new ApiError(403, "Account suspended. Contact support.");
  }
  // if (!user.emailVerified) {
  //   throw new ApiError(403, "Please verify your email before logging in.");
  // }

  const passwordOk = await verifyPassword(body.password, user.password);

  if (!passwordOk) {
    const attempts = (user.failedLoginAttempts ?? 0) + 1;
    const update: Record<string, unknown> = { failedLoginAttempts: attempts };
    if (attempts >= MAX_FAILED_LOGINS) {
      update.lockedUntil = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000);
      update.failedLoginAttempts = 0; // reset counter after locking
    }
    await UserModel.updateOne({ _id: user._id }, { $set: update });
    throw new ApiError(401, INVALID);
  }

  // Success — issue tokens
  const accessToken = signAccessToken(user._id.toString(), user.role);
  const refreshData = signRefreshToken(user._id.toString());

  const refreshEntry = {
    tokenHash: hashToken(refreshData.token),
    device: req.get("user-agent") ?? null,
    ip: req.ip ?? null,
    createdAt: new Date(),
    expiresAt: refreshData.expiresAt,
  };

  // Atomic update: reset lockout counters, append refresh token, stamp login
  await UserModel.updateOne(
    { _id: user._id },
    {
      $set: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        lastLoginIp: req.ip ?? null,
      },
      $push: { refreshTokens: refreshEntry },
    },
  );

  setAuthCookies(res, accessToken, refreshData.token);

  return sendResponse(res, {
    statusCode: 200,
    message: "Logged in successfully",
    data: { user: user.toSafeObject() },
  });
});

// ─── Logout ───────────────────────────────────────────────────────
/**
 * POST /api/v1/auth/logout
 * Removes the refresh token from this device only (multi-device safe).
 * Always clears cookies even if the token isn't found in DB
 * (so a stale/forged cookie still results in clean client state).
 */
export const logout = asyncHandler(async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.[COOKIE_NAMES.REFRESH];

  if (refreshToken && typeof refreshToken === "string") {
    const tokenHash = hashToken(refreshToken);
    // Remove THIS device's token only — other devices stay logged in
    await UserModel.updateOne(
      { "refreshTokens.tokenHash": tokenHash },
      { $pull: { refreshTokens: { tokenHash } } },
    );
  }

  clearAuthCookies(res);

  return sendResponse(res, {
    statusCode: 200,
    message: "Logged out successfully",
    data: null,
  });
});

// ─── Get current user ────────────────────────────────────────────
/**
 * GET /api/v1/auth/me
 * Returns fresh user data from DB (not just token payload).
 * Used by frontend on page load to determine "am I logged in, who am I?"
 */
export const getMe = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ApiError(401, "Authentication required");
  }

  const user = await UserModel.findById(req.user.id);
  if (!user) {
    // Token valid but user deleted from DB — treat as logged out
    clearAuthCookies(res);
    throw new ApiError(401, "Session no longer valid");
  }

  if (user.status === "suspended") {
    clearAuthCookies(res);
    throw new ApiError(403, "Account suspended");
  }

  return sendResponse(res, {
    statusCode: 200,
    message: "Current user fetched",
    data: { user: user.toSafeObject() },
  });
});

// ─── Refresh ─────────────────────────────────────────────────────
/**
 * POST /api/v1/auth/refresh
 *
 * Reads refresh cookie, verifies it cryptographically AND against DB.
 * Issues a fresh access token + rotates the refresh token (security best practice).
 *
 * If the refresh token isn't in the user's refreshTokens[] array, we treat
 * it as a breach: clear cookies and refuse. Either the user logged out, or
 * someone replayed an old token.
 */
export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.[COOKIE_NAMES.REFRESH];

  if (!refreshToken || typeof refreshToken !== "string") {
    throw new ApiError(401, "No refresh token");
  }

  // Cryptographic verify
  const payload = verifyRefreshToken(refreshToken);
  if (!payload) {
    clearAuthCookies(res);
    throw new ApiError(401, "Invalid or expired refresh token");
  }

  // DB verify (the token must still be in user.refreshTokens[])
  const oldTokenHash = hashToken(refreshToken);
  const user = await UserModel.findById(payload.sub).select("+refreshTokens");

  if (!user) {
    clearAuthCookies(res);
    throw new ApiError(401, "User not found");
  }

  const matchingToken = user.refreshTokens?.find(
    (t) => t.tokenHash === oldTokenHash,
  );

  if (!matchingToken) {
    // Token cryptographically valid but not in DB → revoked or replayed.
    // SECURITY: clear ALL refresh tokens for this user (possible breach).
    await UserModel.updateOne(
      { _id: user._id },
      { $set: { refreshTokens: [] } },
    );
    clearAuthCookies(res);
    throw new ApiError(401, "Refresh token revoked. Please log in again.");
  }

  // Check expiry from DB (defense in depth — JWT exp should match but DB wins)
  if (matchingToken.expiresAt < new Date()) {
    await UserModel.updateOne(
      { _id: user._id },
      { $pull: { refreshTokens: { tokenHash: oldTokenHash } } },
    );
    clearAuthCookies(res);
    throw new ApiError(401, "Refresh token expired");
  }

  if (user.status === "suspended") {
    clearAuthCookies(res);
    throw new ApiError(403, "Account suspended");
  }

  // ─── Rotation ───
  // Issue new access + new refresh
  const newAccess = signAccessToken(user._id.toString(), user.role);
  const newRefresh = signRefreshToken(user._id.toString());
  const newRefreshHash = hashToken(newRefresh.token);

  // Atomic: remove old refresh, add new refresh
  await UserModel.updateOne(
    { _id: user._id },
    {
      $pull: { refreshTokens: { tokenHash: oldTokenHash } },
      $push: {
        refreshTokens: {
          tokenHash: newRefreshHash,
          device: req.get("user-agent") ?? null,
          ip: req.ip ?? null,
          createdAt: new Date(),
          expiresAt: newRefresh.expiresAt,
        },
      },
    },
  );

  setAuthCookies(res, newAccess, newRefresh.token);

  return sendResponse(res, {
    statusCode: 200,
    message: "Token refreshed",
    data: null,
  });
});