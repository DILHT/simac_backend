import { Router } from "express";
import { validateRequest } from "@/server/middleware/validate-request";
import {
  registerSchema,
  loginSchema,
  verifyOtpSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  setPasswordSchema,
  inviteUserSchema,
  verifyLoginOtpSchema,
} from "@/server/validations/auth";
import {
  register,
  login,
  logout,
  getMe,
  refresh,
  verifyOtpHandler,
  resendOtp,
  forgotPassword,
  resetPassword,
  setPassword,
  inviteUser,
  googleCallback,
  verifyLoginOtpHandler,
} from "@/server/controllers/auth/auth.controller";
import { requireAuth, requireAdmin } from "../middleware/auth.middleware";
import {
  loginLimiter,
  registerLimiter,
  otpLimiter,
  passwordResetLimiter,
  refreshLimiter,
} from "../middleware/rate-limit";
import { passport } from "@/config/passport";

const authRouter = Router();

/**
 * Every public endpoint here is rate-limited by IP.
 *
 * The controller-side protections are per-ACCOUNT (login lockout, OTP attempt
 * counter) and so do nothing against an attacker who spreads attempts across
 * many accounts, or who resets a counter by requesting a fresh code. These
 * limiters cover that gap. They rely on `trust proxy` being set in app.ts.
 */
authRouter.post(
  "/register",
  registerLimiter,
  validateRequest(registerSchema),
  register,
);
authRouter.post(
  "/verify-otp",
  otpLimiter,
  validateRequest(verifyOtpSchema),
  verifyOtpHandler,
);
authRouter.post(
  "/resend-otp",
  otpLimiter,
  validateRequest(resendOtpSchema),
  resendOtp,
);
authRouter.post("/login", loginLimiter, validateRequest(loginSchema), login);
authRouter.post(
  "/login/verify-otp",
  otpLimiter,
  validateRequest(verifyLoginOtpSchema),
  verifyLoginOtpHandler,
);
authRouter.post("/refresh", refreshLimiter, refresh);
authRouter.post(
  "/forgot-password",
  passwordResetLimiter,
  validateRequest(forgotPasswordSchema),
  forgotPassword,
);
authRouter.post(
  "/reset-password",
  passwordResetLimiter,
  validateRequest(resetPasswordSchema),
  resetPassword,
);
authRouter.post(
  "/set-password",
  passwordResetLimiter,
  validateRequest(setPasswordSchema),
  setPassword,
);

// Admin only
authRouter.post(
  "/admin/invite",
  ...requireAdmin,
  validateRequest(inviteUserSchema),
  inviteUser,
);

// Google OAuth — start
authRouter.get("/google",passport.authenticate("google", {scope: ["profile", "email"],session: false,}),);

// Google OAuth — callback
authRouter.get("/google/callback",passport.authenticate("google", {session: false,failureRedirect: "/sign-in?error=google_auth_failed",}),googleCallback,);
//Authenticated
authRouter.post("/logout", requireAuth, logout);
authRouter.get("/me", requireAuth, getMe);


export default authRouter;