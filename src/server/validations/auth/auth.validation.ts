import { z } from "zod";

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

// ─── DTOs ─────────────────────────────────────────────────────────
export type RegisterDTO = z.infer<typeof registerSchema>["body"];
export type LoginDTO = z.infer<typeof loginSchema>["body"];