import { z } from "zod";

const malawiPhoneRegex = /^(?:\+?265|0)(8|9)\d{8}$/;

export function ageBetween(date: Date, min: number, max: number) {
  const today = new Date();
  let age = today.getFullYear() - date.getFullYear();
  const monthDiff = today.getMonth() - date.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < date.getDate())) {
    age -= 1;
  }

  return age >= min && age <= max;
}

export const basePersonSchema = {
  firstName: z.string().trim().min(2, "First name is required"),
  lastName: z.string().trim().min(2, "Last name is required"),
  email: z.email("Invalid email").trim().toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(malawiPhoneRegex, "Enter a valid Malawian phone number"),
  dateOfBirth: z.coerce.date<Date>({ error: "Date of birth is required" }),
  gender: z.enum(["male", "female"]),
  city: z.string().trim().min(2, "City is required"),
  agreeToTerms: z.boolean().refine((val) => val === true, {
    message: "You must agree to the terms",
  }),
};

export const applicationListQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
    programType: z.enum(["music", "arts_culture"]).optional(),
    status: z
      .enum(["pending", "under_review", "on_hold", "approved", "rejected"])
      .optional(),
    search: z.string().trim().optional(),
  }),
});

export const updateApplicationStatusSchema = z.object({
  body: z.object({
    status: z.enum(["under_review", "on_hold", "rejected"], {
      error: "Invalid status",
    }),
    reviewNotes: z.string().trim().optional().nullable(),
  }),
  params: z.object({
    id: z.string().trim().min(1, "Application id is required"),
  }),
});

export const approveApplicationSchema = z.object({
  body: z.object({
    reviewNotes: z.string().trim().optional().nullable(),
    createStudentAccount: z.boolean().optional().default(false),
  }),
  params: z.object({
    id: z.string().trim().min(1, "Application id is required"),
  }),
});

export const reviewApplicationSchema = z.object({
  body: z.object({
    reviewNotes: z.string().trim().optional().nullable(),
  }),
  params: z.object({
    id: z.string().trim().min(1, "Application id is required"),
  }),
});

export type ApplicationListQueryDTO = z.infer<
  typeof applicationListQuerySchema
>["query"];

export type UpdateApplicationStatusDTO = z.infer<
  typeof updateApplicationStatusSchema
>["body"];

export type ApproveApplicationDTO = z.infer<
  typeof approveApplicationSchema
>["body"];

export type ReviewApplicationDTO = z.infer<
  typeof reviewApplicationSchema
>["body"];
