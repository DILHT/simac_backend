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
import {
  requireAuth,
  requireAdmin,
  requirePermission,
} from "../middleware/auth.middleware";
import { PERMISSIONS as P } from "@/types/permissions";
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
 * Public endpoints are rate-limited by IP: the controller-side protections are
 * per-account and miss attacks spread across many accounts. Needs `trust proxy`.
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
  requirePermission(P.USER_CREATE),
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