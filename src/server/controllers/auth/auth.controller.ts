import type { Request, Response } from "express";
import { UserModel } from "@/server/models/user";
import { uploadToCloudinary } from "@/server/utils/cloudinary";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import crypto from "node:crypto";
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
  signPending2FAToken,
  verifyPending2FAToken,
} from "@/server/utils/jwt";
import {
  setAuthCookies,
  clearAuthCookies,
  COOKIE_NAMES,
  setPending2FACookie,
  clearPending2FACookie,
  PENDING_2FA_COOKIE_NAME,
} from "@/server/utils/cookies";
import type {
  RegisterDTO,
  LoginDTO,
  ResendOtpDTO,
  VerifyOtpDTO,
  ForgotPasswordDTO,
  ResetPasswordDTO,
  SetPasswordDTO,
  VerifyLoginOtpDTO,
} from "@/server/validations/auth";
import { generateOtp, hashOtp,verifyOtp as verifyOtpHash, OTP_MAX_ATTEMPTS, OTP_RESEND_COOLDOWN_SECONDS, otpExpiryDate } from "@/server/utils/otp";
import { frontendUrl, loginOtpTemplate, otpVerificationTemplate, passwordResetTemplate } from "@/server/utils/email-templates";
import { sendEmail } from "@/config/email";
import { env } from "@/config/env";
import { ROLES } from "@/types/roles";
import { permissionsFor } from "@/types/permissions";

// ─── Tunables ─────────────────────────────────────────────────────
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MINUTES = 15;
const RESET_TOKEN_EXPIRY_MINUTES = 30;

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
  const otp = generateOtp();
  const otpHash = await hashOtp(otp);

  const user = await UserModel.create({
    firstName: body.firstName,
    lastName: body.lastName,
    email: body.email,
    password: passwordHash,
    phone: body.phone ?? null,
    role: ROLES.CUSTOMER, // SERVER-ASSIGNED — never trust client
    status: "pending", // becomes "active" after OTP (Slice 4)
    isActive: false,
    emailVerified: false,
    authProvider: "local",
    otpHash,
    otpExpiresAt: otpExpiryDate(),
    otpAttempts: 0,
    otpLastSentAt: new Date(),
  });

  // Fire-and-forget email (don't block the response on email latency)
  const template = otpVerificationTemplate(otp, user.firstName);
  sendEmail({
    to: user.email,
    subject: template.subject,
    html: template.html,
    text: template.text,
  }).catch((err) => console.error("Failed to send OTP email:", err));

  return sendResponse(res, {
    statusCode: 201,
    message: "Account created. Please verify your email to log in.",
    data: { user: user.toSafeObject(),  email: user.email },
  });
});

// ─── Verify OTP ──────────────────────────────────────────────────
export const verifyOtpHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const { email, otp } = req.body as VerifyOtpDTO;

    const user = await UserModel.findOne({ email }).select(
      "+otpHash +otpExpiresAt +otpAttempts +refreshTokens",
    );

    if (!user) {
      throw new ApiError(400, "Invalid verification request");
    }

    if (user.emailVerified) {
      throw new ApiError(400, "Email is already verified. Please log in.");
    }

    if (!user.otpHash || !user.otpExpiresAt) {
      throw new ApiError(400, "No active verification code. Request a new one.");
    }

    if (user.otpExpiresAt < new Date()) {
      // Clear expired OTP
      await UserModel.updateOne(
        { _id: user._id },
        {
          $set: {
            otpHash: null,
            otpExpiresAt: null,
            otpAttempts: 0,
          },
        },
      );
      throw new ApiError(400, "Code expired. Request a new one.");
    }

    if ((user.otpAttempts ?? 0) >= OTP_MAX_ATTEMPTS) {
      await UserModel.updateOne(
        { _id: user._id },
        {
          $set: {
            otpHash: null,
            otpExpiresAt: null,
            otpAttempts: 0,
          },
        },
      );
      throw new ApiError(429, "Too many failed attempts. Request a new code.");
    }

    const ok = await verifyOtpHash(otp, user.otpHash);

    if (!ok) {
      await UserModel.updateOne(
        { _id: user._id },
        { $inc: { otpAttempts: 1 } },
      );
      throw new ApiError(400, "Invalid verification code");
    }

    // Success — activate user, clear OTP, auto-login
    const accessToken = signAccessToken(user._id.toString(), user.role);
    const refreshData = signRefreshToken(user._id.toString());

    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          emailVerified: true,
          status: "active",
          isActive: true,
          otpHash: null,
          otpExpiresAt: null,
          otpAttempts: 0,
          otpLastSentAt: null,
          lastLoginAt: new Date(),
          lastLoginIp: req.ip ?? null,
        },
        $push: {
          refreshTokens: {
            tokenHash: hashToken(refreshData.token),
            device: req.get("user-agent") ?? null,
            ip: req.ip ?? null,
            createdAt: new Date(),
            expiresAt: refreshData.expiresAt,
          },
        },
      },
    );

    setAuthCookies(res, accessToken, refreshData.token);

    // Re-fetch for clean response (or just construct safe object manually)
    const fresh = await UserModel.findById(user._id);
    return sendResponse(res, {
      statusCode: 200,
      message: "Email verified. You are now logged in.",
      data: { user: fresh?.toSafeObject() },
    });
  },
);

// ─── Resend OTP ──────────────────────────────────────────────────
export const resendOtp = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body as ResendOtpDTO;

  const user = await UserModel.findOne({ email }).select(
    "+otpLastSentAt",
  );

  // Don't reveal whether the email exists (anti-enumeration)
  const GENERIC_OK = {
    statusCode: 200,
    message: "If an account exists for this email, a new code has been sent.",
    data: null,
  };

  if (!user || user.emailVerified) {
    return sendResponse(res, GENERIC_OK);
  }

  // Cooldown check
  if (user.otpLastSentAt) {
    const secondsSince =
      (Date.now() - user.otpLastSentAt.getTime()) / 1000;
    if (secondsSince < OTP_RESEND_COOLDOWN_SECONDS) {
      const wait = Math.ceil(OTP_RESEND_COOLDOWN_SECONDS - secondsSince);
      throw new ApiError(
        429,
        `Please wait ${wait} seconds before requesting another code.`,
      );
    }
  }

  const otp = generateOtp();
  const otpHash = await hashOtp(otp);

  await UserModel.updateOne(
    { _id: user._id },
    {
      $set: {
        otpHash,
        otpExpiresAt: otpExpiryDate(),
        otpAttempts: 0,
        otpLastSentAt: new Date(),
      },
    },
  );

  const template = otpVerificationTemplate(otp, user.firstName);
  sendEmail({
    to: user.email,
    subject: template.subject,
    html: template.html,
    text: template.text,
  }).catch((err) => console.error("Failed to send OTP email:", err));

  return sendResponse(res, GENERIC_OK);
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
  if (!user.emailVerified) {
    throw new ApiError(403,
    "Email not verified. Please check your inbox for the verification code.",);
  }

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

  // ─── 2FA gate (opt-in — dormant until user.twoFactorEnabled is true) ────────
  if (user.twoFactorEnabled) {
    const otp = generateOtp();
    const otpHash = await hashOtp(otp);

    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          failedLoginAttempts: 0,
          lockedUntil: null,
          otpHash,
          otpExpiresAt: otpExpiryDate(),
          otpAttempts: 0,
          otpLastSentAt: new Date(),
        },
      },
    );

    const tpl = loginOtpTemplate(otp, user.firstName);
    const sent = await sendEmail({ to: user.email, subject: tpl.subject, html: tpl.html, text: tpl.text });
    if (!sent.ok) throw new ApiError(502, "Couldn't send your login code. Please try again.");

    setPending2FACookie(res, signPending2FAToken(user._id.toString()));

    return sendResponse(res, {
      statusCode: 200,
      message: "A login code has been sent to your email.",
      data: { twoFactorRequired: true },
    });
  }
  // ─── non-2FA users fall through to the normal token issue below ─────────────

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
    // `permissions` ships with the session so the admin UI can hide what the
    // user cannot do. It is derived from the role on every request, so it
    // cannot drift from what requirePermission() enforces.
    data: {
      user: { ...user.toSafeObject(), permissions: permissionsFor(user.role) },
    },
  });
});

/**
 * PATCH /api/v1/auth/me — the signed-in user edits their own profile.
 *
 * Separate from PATCH /user-management/users/:id, which is admin-only behind
 * USER_UPDATE: without this a customer had no way to change their own name,
 * phone or picture, and an admin could only do it by editing themselves as a
 * record in the Users table.
 *
 * SECURITY: the id comes from the session, never the request, and only these
 * four fields are read. role, status and isActive are deliberately absent —
 * self-service must not be a privilege-escalation path. Email is absent too:
 * changing it would detach the account from its verified address, and order
 * history is matched on exactly that.
 */
export const updateMe = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new ApiError(401, "Authentication required");

  const body = req.body as {
    firstName?: string;
    lastName?: string;
    phone?: string | null;
    avatar?: string;
  };

  const updateBody: Record<string, unknown> = {};
  if (body.firstName !== undefined) updateBody.firstName = body.firstName;
  if (body.lastName !== undefined) updateBody.lastName = body.lastName;
  if (body.phone !== undefined) updateBody.phone = body.phone;
  if (body.avatar !== undefined) updateBody.avatar = body.avatar;

  if (req.file) {
    const result = await uploadToCloudinary(req.file.buffer, {
      folder: "simac/users",
      public_id: `avatar_${req.user.id}`,
      overwrite: true,
      invalidate: true,
      resource_type: "image",
      transformation: [
        { width: 400, height: 400, crop: "fill", gravity: "face" },
      ],
    });
    updateBody.avatar = result.secure_url;
  }

  const user = await UserModel.findByIdAndUpdate(
    req.user.id,
    { $set: updateBody },
    { new: true, runValidators: true },
  );
  if (!user) throw new ApiError(404, "User not found");

  return sendResponse(res, {
    statusCode: 200,
    message: "Profile updated",
    // Same shape as GET /me so the client can refresh its session from this.
    data: {
      user: { ...user.toSafeObject(), permissions: permissionsFor(user.role) },
    },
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

  // Rotation can't $pull and $push the SAME array in one update (Mongo code 40).
  // We already have user.refreshTokens loaded, so rebuild it in memory — drop the
  // rotated-out token AND any expired ones — then write it once with $set.
  const now = new Date();
  const survivors = (user.refreshTokens ?? [])
    .filter((t) => t.tokenHash !== oldTokenHash && t.expiresAt > now)
    .map((t) => ({
      tokenHash: t.tokenHash,
      device: t.device ?? null,
      ip: t.ip ?? null,
      createdAt: t.createdAt,
      expiresAt: t.expiresAt,
    }));

  const nextRefreshTokens = survivors.concat({
    tokenHash: newRefreshHash,
    device: req.get("user-agent") ?? null,
    ip: req.ip ?? null,
    createdAt: now,
    expiresAt: newRefresh.expiresAt,
  });

  await UserModel.updateOne(
    { _id: user._id },
    { $set: { refreshTokens: nextRefreshTokens } },
  );

  setAuthCookies(res, newAccess, newRefresh.token);

  return sendResponse(res, {
    statusCode: 200,
    message: "Token refreshed",
    data: null,
  });
});

// ─── Forgot Password ─────────────────────────────────────────────
export const forgotPassword = asyncHandler(
  async (req: Request, res: Response) => {
    const { email } = req.body as ForgotPasswordDTO;

    const user = await UserModel.findOne({ email });

    // Generic response either way (anti-enumeration)
    const GENERIC_OK = {
      statusCode: 200,
      message:
        "If an account exists for this email, a reset link has been sent.",
      data: null,
    };

    if (!user) return sendResponse(res, GENERIC_OK);

    // Don't allow password reset for Google-only accounts
    if (user.authProvider === "google" && !user.password) {
      // Could send a different email explaining — for now, silent generic response
      return sendResponse(res, GENERIC_OK);
    }

    // Generate raw token (sent in email), store only the hash
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");

    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          resetTokenHash: tokenHash,
          resetTokenExpiresAt: new Date(
            Date.now() + RESET_TOKEN_EXPIRY_MINUTES * 60 * 1000,
          ),
        },
      },
    );

    const resetUrl = frontendUrl(`/change-password?token=${rawToken}`);
    const template = passwordResetTemplate(resetUrl, user.firstName);
    sendEmail({
      to: user.email,
      subject: template.subject,
      html: template.html,
      text: template.text,
    }).catch((err) => console.error("Failed to send reset email:", err));

    return sendResponse(res, GENERIC_OK);
  },
);

// ─── Reset Password ──────────────────────────────────────────────
export const resetPassword = asyncHandler(
  async (req: Request, res: Response) => {
    const { token, newPassword } = req.body as ResetPasswordDTO;

    const strength = validatePasswordStrength(newPassword);
    if (!strength.ok) {
      throw new ApiError(400, strength.reason ?? "Weak password");
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

    const user = await UserModel.findOne({
      resetTokenHash: tokenHash,
    }).select("+resetTokenHash +resetTokenExpiresAt");

    if (!user || !user.resetTokenExpiresAt) {
      throw new ApiError(400, "Invalid or expired reset token");
    }

    if (user.resetTokenExpiresAt < new Date()) {
      await UserModel.updateOne(
        { _id: user._id },
        { $set: { resetTokenHash: null, resetTokenExpiresAt: null } },
      );
      throw new ApiError(400, "Reset token expired");
    }

    const newHash = await hashPassword(newPassword);

    // SECURITY: clear all refresh tokens — force re-login everywhere
    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          password: newHash,
          passwordChangedAt: new Date(),
          resetTokenHash: null,
          resetTokenExpiresAt: null,
          failedLoginAttempts: 0,
          lockedUntil: null,
          refreshTokens: [],
        },
      },
    );

    return sendResponse(res, {
      statusCode: 200,
      message: "Password updated. Please log in with your new password.",
      data: null,
    });
  },
);


// ─── Admin Invite User ───────────────────────────────────────────
// ─── Set Password (from invite or application approval) ─────────
export const setPassword = asyncHandler(
  async (req: Request, res: Response) => {
    const { token, password } = req.body as SetPasswordDTO;

    const strength = validatePasswordStrength(password);
    if (!strength.ok) {
      throw new ApiError(400, strength.reason ?? "Weak password");
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

    const user = await UserModel.findOne({
      resetTokenHash: tokenHash,
    }).select("+resetTokenHash +resetTokenExpiresAt");

    if (!user || !user.resetTokenExpiresAt) {
      throw new ApiError(400, "Invalid or expired token");
    }

    if (user.resetTokenExpiresAt < new Date()) {
      await UserModel.updateOne(
        { _id: user._id },
        { $set: { resetTokenHash: null, resetTokenExpiresAt: null } },
      );
      throw new ApiError(400, "Token expired");
    }

    const passwordHash = await hashPassword(password);

    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          password: passwordHash,
          passwordChangedAt: new Date(),
          status: "active",
          isActive: true,
          emailVerified: true, // setting password via emailed link proves ownership
          resetTokenHash: null,
          resetTokenExpiresAt: null,
        },
      },
    );

    return sendResponse(res, {
      statusCode: 200,
      message: "Password set. You can now log in.",
      data: null,
    });
  },
);

// ─── Verify Login OTP (2FA second step) ────────────────────────────
export const verifyLoginOtpHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const pendingToken = req.cookies?.[PENDING_2FA_COOKIE_NAME];
    if (!pendingToken) {
      throw new ApiError(401, "No pending login. Please start again.");
    }

    const payload = verifyPending2FAToken(pendingToken);
    if (!payload) {
      clearPending2FACookie(res);
      throw new ApiError(401, "Login session expired. Please start again.");
    }

    const { otp } = req.body as VerifyLoginOtpDTO;
    const user = await UserModel.findById(payload.sub).select(
      "+otpHash +otpExpiresAt +otpAttempts +refreshTokens",
    );

    if (!user || !user.twoFactorEnabled) {
      clearPending2FACookie(res);
      throw new ApiError(400, "Invalid login request");
    }

    if (!user.otpHash || !user.otpExpiresAt) {
      throw new ApiError(400, "No active code. Start again.");
    }

    if (user.otpExpiresAt < new Date()) {
      await UserModel.updateOne(
        { _id: user._id },
        { $set: { otpHash: null, otpExpiresAt: null, otpAttempts: 0 } },
      );
      clearPending2FACookie(res);
      throw new ApiError(400, "Code expired. Start again.");
    }

    if ((user.otpAttempts ?? 0) >= OTP_MAX_ATTEMPTS) {
      await UserModel.updateOne(
        { _id: user._id },
        { $set: { otpHash: null, otpExpiresAt: null, otpAttempts: 0 } },
      );
      clearPending2FACookie(res);
      throw new ApiError(429, "Too many attempts. Start again.");
    }

    const ok = await verifyOtpHash(otp, user.otpHash);
    if (!ok) {
      await UserModel.updateOne({ _id: user._id }, { $inc: { otpAttempts: 1 } });
      throw new ApiError(400, "Invalid code");
    }

    // Success — issue real session
    const accessToken = signAccessToken(user._id.toString(), user.role);
    const refreshData = signRefreshToken(user._id.toString());

    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          otpHash: null,
          otpExpiresAt: null,
          otpAttempts: 0,
          otpLastSentAt: null,
          lastLoginAt: new Date(),
          lastLoginIp: req.ip ?? null,
        },
        $push: {
          refreshTokens: {
            tokenHash: hashToken(refreshData.token),
            device: req.get("user-agent") ?? null,
            ip: req.ip ?? null,
            createdAt: new Date(),
            expiresAt: refreshData.expiresAt,
          },
        },
      },
    );

    clearPending2FACookie(res);
    setAuthCookies(res, accessToken, refreshData.token);

    const fresh = await UserModel.findById(user._id);
    return sendResponse(res, {
      statusCode: 200,
      message: "Logged in successfully.",
      data: { user: fresh?.toSafeObject() },
    });
  },
);

// ─── Google OAuth Callback ───────────────────────────────────────
/**
 * Called by Passport after Google authentication succeeds.
 * Three cases:
 *   a. User has googleId already → login
 *   b. User has same email but no googleId → link accounts
 *   c. No user → create new (customer, active, verified)
 */
export const googleCallback = asyncHandler(
  async (req: Request, res: Response) => {
    // Passport attaches the Google profile to req.user
    // We rename it for clarity since we use req.user for our authed user elsewhere.
    const profile = req.user as
      | {
          id: string;
          emails?: Array<{ value: string; verified?: boolean }>;
          name?: { givenName?: string; familyName?: string };
          photos?: Array<{ value: string }>;
        }
      | undefined;

    if (!profile?.id || !profile.emails?.[0]?.value) {
      return res.redirect(
        `${env.FRONTEND_URL}/sign-in?error=google_auth_failed`,
      );
    }

    const googleId = profile.id;
    const email = profile.emails[0].value.toLowerCase();
    const firstName = profile.name?.givenName ?? "User";
    const lastName = profile.name?.familyName ?? "";
    const avatar = profile.photos?.[0]?.value ?? null;

    // Find or create
    let user = await UserModel.findOne({
      $or: [{ googleId }, { email }],
    }).select("+refreshTokens");

    // SECURITY: before linking — linking can activate an account, so checking
    // after would let a suspended user reactivate themselves via Google.
    if (user && user.status === "suspended") {
      return res.redirect(`${env.FRONTEND_URL}/sign-in?error=suspended`);
    }

    if (!user) {
      // Case c: brand new user
      user = await UserModel.create({
        firstName,
        lastName,
        email,
        password: null,
        avatar,
        role: ROLES.CUSTOMER,
        status: "active",
        isActive: true,
        emailVerified: true, // Google already verified the email
        authProvider: "google",
        googleId,
      });
    } else if (!user.googleId) {
      // Case b: link Google to existing password account. "pending" means signup
      // was never completed and Google has now proved the address, so activate.
      // A deactivated account is left alone — that was an admin decision.
      const finishingSignup = user.status === "pending";
      await UserModel.updateOne(
        { _id: user._id },
        {
          $set: {
            googleId,
            emailVerified: true, // Google verifies the email
            avatar: user.avatar ?? avatar,
            ...(finishingSignup && { status: "active", isActive: true }),
          },
        },
      );
      // Refresh user for token issuance
      user = (await UserModel.findById(user._id).select("+refreshTokens"))!;
    }
    // Case a: user.googleId exists — proceed to issue tokens

    // Fail closed, matching the password path — checking only "suspended" let a
    // deactivated user get a full session via Google.
    if (!user.isActive || user.status !== "active") {
      return res.redirect(`${env.FRONTEND_URL}/sign-in?error=account_inactive`);
    }

    // Issue tokens (same as login)
    const accessToken = signAccessToken(user._id.toString(), user.role);
    const refreshData = signRefreshToken(user._id.toString());

    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          lastLoginAt: new Date(),
          lastLoginIp: req.ip ?? null,
        },
        $push: {
          refreshTokens: {
            tokenHash: hashToken(refreshData.token),
            device: req.get("user-agent") ?? null,
            ip: req.ip ?? null,
            createdAt: new Date(),
            expiresAt: refreshData.expiresAt,
          },
        },
      },
    );

    setAuthCookies(res, accessToken, refreshData.token);

    // Redirect to frontend
    return res.redirect(`${env.FRONTEND_URL}/oauth-callback?status=success`);
  },
);