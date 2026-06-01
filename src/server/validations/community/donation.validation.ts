import { z } from "zod";

export const createDonationSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(1, "Full name is required"),
    email: z.email("Valid email is required"),
    phone: z.string().trim().optional().nullable(),
    currency: z.string().trim().min(1, "Currency is required"),
    amount: z.number().positive("Donation amount must be greater than 0"),
    purpose: z.string().trim().max(500, "Purpose cannot exceed 500 characters").optional().nullable(),
    notes: z.string().trim().max(1000, "Notes cannot exceed 1000 characters").optional().nullable(),
  }),
});

export const updateDonationSchema = z.object({
  body: z.object({
    status: z
      .enum(["pending", "confirmed", "failed", "rejected", "refunded"])
      .optional(),
    notes: z.string().trim().max(1000, "Notes cannot exceed 1000 characters").optional().nullable(),
  }),
  params: z.object({
    id: z.string().trim().min(1, "Donation id is required"),
  }),
});

export const txRefSchema = z.object({
  params: z.object({
    txRef: z.string().trim().min(1, "Transaction reference is required"),
  }),
});

export type CreateDonationDTO = z.infer<typeof createDonationSchema>["body"];
export type UpdateDonationDTO = z.infer<typeof updateDonationSchema>["body"];
