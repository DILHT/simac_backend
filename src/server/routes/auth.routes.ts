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
import { requireAuth, requireRole } from "../middleware/auth.middleware";
import { passport } from "@/config/passport";

const authRouter = Router();

//public
authRouter.post("/register", validateRequest(registerSchema), register);
authRouter.post("/verify-otp", validateRequest(verifyOtpSchema), verifyOtpHandler);
authRouter.post("/resend-otp", validateRequest(resendOtpSchema), resendOtp);
authRouter.post("/login", validateRequest(loginSchema), login);
authRouter.post("/login/verify-otp", validateRequest(verifyLoginOtpSchema), verifyLoginOtpHandler);
authRouter.post("/refresh", refresh);
authRouter.post("/forgot-password",validateRequest(forgotPasswordSchema),forgotPassword,);
authRouter.post("/reset-password",validateRequest(resetPasswordSchema),resetPassword,);
authRouter.post("/set-password",validateRequest(setPasswordSchema),setPassword,);

// Admin only
authRouter.post("/admin/invite",requireAuth,requireRole("admin"),validateRequest(inviteUserSchema),inviteUser,);

// Google OAuth — start
authRouter.get("/google",passport.authenticate("google", {scope: ["profile", "email"],session: false,}),);

// Google OAuth — callback
authRouter.get("/google/callback",passport.authenticate("google", {session: false,failureRedirect: "/sign-in?error=google_auth_failed",}),googleCallback,);
//Authenticated
authRouter.post("/logout", requireAuth, logout);
authRouter.get("/me", requireAuth, getMe);


export default authRouter;