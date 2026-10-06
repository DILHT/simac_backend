import { z } from "zod";
import { REGISTRATION_STATUSES } from "@/types/registration.types";

const objectIdField = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

// ─── Public: register for an event ───────────────────────────────
export const createRegistrationSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(120, "Name cannot exceed 120 characters"),
    // zod 4 top-level validator, not the deprecated .string().email().
    // Order matters: trim/lowercase must run BEFORE the format check, or a
    // pasted "  Me@Example.com " is rejected as invalid. Hence the pipe.
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email("Invalid email address")),
    phone: z
      .string()
      .trim()
      .max(30, "Phone cannot exceed 30 characters")
      .optional(),
    eventId: objectIdField,
  }),
});

// ─── Admin: update a registration ────────────────────────────────
export const updateRegistrationSchema = z.object({
  body: z
    .object({
      status: z.enum(REGISTRATION_STATUSES).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided to update",
    }),
  params: z.object({ id: objectIdField }),
});

export const registrationIdSchema = z.object({
  params: z.object({ id: objectIdField }),
});

export const eventIdParamSchema = z.object({
  params: z.object({ eventId: objectIdField }),
});

export const listRegistrationsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    // Named to match createRegistrationSchema. They disagreed before, and the
    // admin UI sent the create name to the list endpoint — zod stripped it, so
    // every event's registrations came back as if they were one event's.
    eventId: objectIdField.optional(),
    status: z.enum(REGISTRATION_STATUSES).optional(),
    search: z.string().trim().optional(),
  }),
});

export type CreateRegistrationDTO = z.infer<
  typeof createRegistrationSchema
>["body"];
export type UpdateRegistrationDTO = z.infer<
  typeof updateRegistrationSchema
>["body"];
export type ListRegistrationsQueryDTO = z.infer<
  typeof listRegistrationsQuerySchema
>["query"];
