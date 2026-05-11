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