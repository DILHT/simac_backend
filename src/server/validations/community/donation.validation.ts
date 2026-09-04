import { z } from "zod";
import { DONATION_CURRENCIES } from "@/types/enums";

const DONATION_STATUSES = [
  "pending",
  "confirmed",
  "failed",
  "rejected",
  "refunded",
] as const;

export const createDonationSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(1, "Full name is required"),
    email: z.email("Valid email is required"),
    phone: z.string().trim().optional().nullable(),
    currency: z.enum(DONATION_CURRENCIES, {
      message: `Currency must be one of ${DONATION_CURRENCIES.join(", ")}`,
    }),
    // No ceiling and no floor beyond "greater than zero" — the donor decides.
    // `.finite()` rejects Infinity/NaN, which would otherwise reach the gateway.
    amount: z.coerce
      .number()
      .finite("Donation amount must be a number")
      .positive("Donation amount must be greater than 0"),
    isAnonymous: z.boolean().optional(),
    purpose: z
      .string()
      .trim()
      .max(500, "Purpose cannot exceed 500 characters")
      .optional()
      .nullable(),
    notes: z
      .string()
      .trim()
      .max(1000, "Notes cannot exceed 1000 characters")
      .optional()
      .nullable(),
  }),
});

export const donationListQuerySchema = z.object({
  query: z.object({
    status: z.enum(DONATION_STATUSES).optional(),
    currency: z.enum(DONATION_CURRENCIES).optional(),
    search: z.string().trim().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
  }),
});

export const updateDonationSchema = z.object({
  body: z.object({
    status: z.enum(DONATION_STATUSES).optional(),
    notes: z
      .string()
      .trim()
      .max(1000, "Notes cannot exceed 1000 characters")
      .optional()
      .nullable(),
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
export type DonationListQueryDTO = z.infer<
  typeof donationListQuerySchema
>["query"];
export type UpdateDonationDTO = z.infer<typeof updateDonationSchema>["body"];
