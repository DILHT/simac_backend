import { z } from "zod";
import { INVITABLE_ROLES } from "@/types/roles";

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .email("Invalid email address");

const passwordField = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters")
  .regex(/[a-zA-Z]/, "Password must contain at least one letter")
  .regex(/[0-9]/, "Password must contain at least one number");

// ─── Register ─────────────────────────────────────────────────────
export const registerSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(1, "First name is required").max(60),
    lastName: z.string().trim().min(1, "Last name is required").max(60),
    email: emailField,
    password: passwordField,
    phone: z.string().trim().max(30).optional(),
  }),
});

// ─── Login ────────────────────────────────────────────────────────
export const loginSchema = z.object({
  body: z.object({
    email: emailField,
    password: z.string().min(1, "Password is required"),
  }),
});

// ─── Logout ───────────────────────────────────────────────────────
export const logoutSchema = z.object({
  body: z.object({}).optional(),
});

//_____ OTP verification ───────────────────────────────────────────────
export const verifyOtpSchema = z.object({
  body: z.object({
    email: emailField,
    otp: z
    
      .string()
      .trim()
      .regex(/^\d{6}$/, "OTP must be a 6-digit number"),
    }),

  });
  export const resendOtpSchema = z.object({
    body: z.object({
      email: emailField,
    }),
  });

  // ─── Forgot / Reset password ─────────────────────────────────────
export const forgotPasswordSchema = z.object({
  body: z.object({
    email: emailField,
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(1, "Token is required"),
    newPassword: passwordField,
  }),
});

// ─── Admin invite ────────────────────────────────────────────────
export const inviteUserSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(1).max(60),
    lastName: z.string().trim().min(1).max(60),
    email: emailField,
    role: z.enum(INVITABLE_ROLES, {
      message: "Role must be manager, staff, customer, or student",
    }),
    phone: z.string().trim().max(30).optional(),
  }),
});

// ─── Set password (invite or application activation) ─────────────
export const setPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(1, "Token is required"),
    password: passwordField,
  }),
});



// ─── Login 2FA OTP verify ────────────────────────────────────────
export const verifyLoginOtpSchema = z.object({
  body: z.object({
    otp: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
  }),
});

// ─── DTOs ─────────────────────────────────────────────────────────
export type RegisterDTO = z.infer<typeof registerSchema>["body"];
export type LoginDTO = z.infer<typeof loginSchema>["body"];
export type VerifyOtpDTO = z.infer<typeof verifyOtpSchema>["body"];
export type ResendOtpDTO = z.infer<typeof resendOtpSchema>["body"];
export type ForgotPasswordDTO = z.infer<typeof forgotPasswordSchema>["body"];
export type ResetPasswordDTO = z.infer<typeof resetPasswordSchema>["body"];
export type InviteUserDTO = z.infer<typeof inviteUserSchema>["body"];
export type SetPasswordDTO = z.infer<typeof setPasswordSchema>["body"];
export type VerifyLoginOtpDTO = z.infer<typeof verifyLoginOtpSchema>["body"];
