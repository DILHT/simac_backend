import { z } from "zod";
import {
  IN_KIND_CATEGORIES,
  IN_KIND_CONDITIONS,
  IN_KIND_HANDOVERS,
  IN_KIND_STATUSES,
} from "@/types/enums";

const idParam = z.object({
  id: z.string().trim().min(1, "In-kind donation id is required"),
});

export const createInKindDonationSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(1, "Full name is required"),
    email: z.email("Valid email is required").trim(),
    phone: z.string().trim().min(1, "Phone number is required"),
    categories: z
      .array(z.enum(IN_KIND_CATEGORIES))
      .min(1, "Select at least one category of items"),
    description: z
      .string()
      .trim()
      .min(1, "Tell us what you are giving")
      .max(2000, "Description cannot exceed 2000 characters"),
    quantity: z.coerce
      .number()
      .int("Quantity must be a whole number")
      .min(1, "Quantity must be at least 1"),
    condition: z.enum(IN_KIND_CONDITIONS),
    handover: z.enum(IN_KIND_HANDOVERS),
  }),
});

export const inKindDonationListQuerySchema = z.object({
  query: z.object({
    status: z.enum(IN_KIND_STATUSES).optional(),
    category: z.enum(IN_KIND_CATEGORIES).optional(),
    condition: z.enum(IN_KIND_CONDITIONS).optional(),
    search: z.string().trim().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
  }),
});

export const updateInKindDonationStatusSchema = z.object({
  body: z.object({
    status: z.enum(IN_KIND_STATUSES),
    notes: z.string().trim().max(1000).optional().nullable(),
    // Only meaningful on the "scheduled" transition; ignored otherwise.
    scheduledFor: z.coerce.date().optional().nullable(),
  }),
  params: idParam,
});

export const updateInKindDonationNotesSchema = z.object({
  body: z.object({
    notes: z
      .string()
      .trim()
      .max(1000, "Notes cannot exceed 1000 characters")
      .optional()
      .nullable(),
    scheduledFor: z.coerce.date().optional().nullable(),
  }),
  params: idParam,
});

export type CreateInKindDonationDTO = z.infer<
  typeof createInKindDonationSchema
>["body"];
export type InKindDonationListQueryDTO = z.infer<
  typeof inKindDonationListQuerySchema
>["query"];
export type UpdateInKindDonationStatusDTO = z.infer<
  typeof updateInKindDonationStatusSchema
>["body"];
export type UpdateInKindDonationNotesDTO = z.infer<
  typeof updateInKindDonationNotesSchema
>["body"];
