import { z } from "zod";
import { ENQUIRY_STATUSES } from "@/types/enquiry.types";

const objectIdField = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

// ─── Public: submit an enquiry ───────────────────────────────────
export const createEnquirySchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, "Name is required").max(120),
    email: z.string().trim().toLowerCase().email("Invalid email address"),
    phone: z.string().trim().max(30).optional(),
    subject: z.string().trim().min(1, "Subject is required").max(200),
    message: z.string().trim().min(1, "Message is required").max(5000),
  }),
});

// ─── Admin: update status / notes ────────────────────────────────
export const updateEnquirySchema = z.object({
  body: z
    .object({
      status: z.enum(ENQUIRY_STATUSES).optional(),
      adminNotes: z.string().trim().max(2000).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided to update",
    }),
  params: z.object({ id: objectIdField }),
});

export const enquiryIdSchema = z.object({
  params: z.object({ id: objectIdField }),
});

export const listEnquiriesQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(ENQUIRY_STATUSES).optional(),
    search: z.string().trim().optional(),
  }),
});

export type CreateEnquiryDTO = z.infer<typeof createEnquirySchema>["body"];
export type UpdateEnquiryDTO = z.infer<typeof updateEnquirySchema>["body"];
export type ListEnquiriesQueryDTO = z.infer<typeof listEnquiriesQuerySchema>["query"];