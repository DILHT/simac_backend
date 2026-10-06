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
  verifyLoginOtpSchema,
} from "@/server/validations/auth";
import {
  register,
  login,
  logout,
  getMe,
  updateMe,
  refresh,
  verifyOtpHandler,
  resendOtp,
  forgotPassword,
  resetPassword,
  setPassword,
  googleCallback,
  verifyLoginOtpHandler,
} from "@/server/controllers/auth/auth.controller";
import { uploadSingle } from "@/server/middleware/upload";
import { requireAuth } from "../middleware/auth.middleware";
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

// Adding a user (which issues the invite email) lives with the rest of user
// administration: POST /user-management/users.

// Google OAuth — start
authRouter.get("/google",passport.authenticate("google", {scope: ["profile", "email"],session: false,}),);

// Google OAuth — callback
authRouter.get("/google/callback",passport.authenticate("google", {session: false,failureRedirect: "/sign-in?error=google_auth_failed",}),googleCallback,);
//Authenticated
authRouter.post("/logout", requireAuth, logout);
authRouter.get("/me", requireAuth, getMe);
// Self-service profile. Auth only — no admin permission, because this edits
// the caller's own record and nothing else.
authRouter.patch("/me", requireAuth, uploadSingle("avatar"), updateMe);


export default authRouter;