import { z } from "zod";
import {
  EVENT_STATUSES,
  PRICING_TYPES,
  CURRENCIES,
  EVENT_TIMEFRAMES,
} from "@/types/event.types";

const objectIdField = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

const titleField = z
  .string()
  .trim()
  .min(1, "Title is required")
  .max(200, "Title cannot exceed 200 characters");

const descriptionField = z
  .string()
  .min(1, "Description is required")
  .max(50_000, "Description cannot exceed 50,000 characters");

// Free text, not an enum — see EVENT_CATEGORY_SUGGESTIONS for the UI picker.
const categoryField = z
  .string()
  .trim()
  .min(1, "Category is required")
  .max(60, "Category cannot exceed 60 characters");

const locationField = z
  .string()
  .trim()
  .min(1, "Location is required")
  .max(200, "Location cannot exceed 200 characters");

// zod 4 top-level ISO validator. `offset: true` accepts both "…Z" and "…+02:00",
// which is what a date picker sends. Plain "2026-10-01" is rejected.
const isoDateField = z.iso.datetime({
  offset: true,
  message: "Must be an ISO 8601 date-time string",
});

// Integer MINOR units (tambala/cents). Coerced because a form may send "2500".
const priceField = z.coerce
  .number()
  .int("Price must be a whole number in minor units (tambala/cents)")
  .min(0, "Price cannot be negative");

const capacityField = z.coerce
  .number()
  .int("Capacity must be a whole number")
  .min(1, "Capacity must be at least 1")
  .nullable()
  .optional();

// Link only — no upload. "" is allowed so an admin can clear it; the controller
// normalises "" and any non-YouTube URL to null.
const videoField = z
  .url("Must be a valid URL")
  .trim()
  .optional()
  .or(z.literal(""));

/**
 * A paid event must carry a real price. Only enforced when `price` is actually
 * present: on a PATCH that flips pricingType to "paid" without resending price,
 * the model's pre-validate hook is the backstop (it sees the stored value).
 */
const paidRequiresPrice = (data: {
  pricingType?: string;
  price?: number;
}): boolean =>
  data.pricingType !== "paid" || data.price === undefined || data.price > 0;

const PAID_PRICE_ISSUE = {
  message: "A paid event must have a price greater than 0",
  path: ["price"],
};

/** endDate, when both are supplied, must not precede startDate. */
const endAfterStart = (data: {
  startDate?: string;
  endDate?: string | null;
}): boolean => {
  if (!data.startDate || !data.endDate) return true;
  return new Date(data.endDate).getTime() >= new Date(data.startDate).getTime();
};

const END_DATE_ISSUE = {
  message: "End date cannot be before start date",
  path: ["endDate"],
};

export const createEventSchema = z.object({
  body: z
    .object({
      title: titleField,
      description: descriptionField,
      category: categoryField,
      startDate: isoDateField,
      endDate: isoDateField.nullable().optional(),
      location: locationField,
      pricingType: z.enum(PRICING_TYPES).optional(),
      price: priceField.optional(),
      currency: z.enum(CURRENCIES).optional(),
      capacity: capacityField,
      video: videoField,
      status: z.enum(EVENT_STATUSES).optional(),
      featured: z.boolean().optional(),
    })
    .refine(paidRequiresPrice, PAID_PRICE_ISSUE)
    .refine(endAfterStart, END_DATE_ISSUE),
});

export const updateEventSchema = z.object({
  body: z
    .object({
      title: titleField.optional(),
      description: descriptionField.optional(),
      category: categoryField.optional(),
      startDate: isoDateField.optional(),
      endDate: isoDateField.nullable().optional(),
      location: locationField.optional(),
      pricingType: z.enum(PRICING_TYPES).optional(),
      price: priceField.optional(),
      currency: z.enum(CURRENCIES).optional(),
      capacity: capacityField,
      video: videoField,
      status: z.enum(EVENT_STATUSES).optional(),
      featured: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided to update",
    })
    .refine(paidRequiresPrice, PAID_PRICE_ISSUE)
    .refine(endAfterStart, END_DATE_ISSUE),
  params: z.object({ id: objectIdField }),
});

export const eventIdSchema = z.object({
  params: z.object({ id: objectIdField }),
});

export const eventSlugSchema = z.object({
  params: z.object({
    slug: z
      .string()
      .trim()
      .min(1)
      .regex(/^[a-z0-9-]+$/, "Invalid slug format"),
  }),
});

export const listEventsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    category: categoryField.optional(),
    search: z.string().trim().optional(),
    status: z.enum(EVENT_STATUSES).optional(),
    // Query strings are text — "false" is truthy, so never z.coerce.boolean().
    featured: z.enum(["true", "false"]).optional(),
    timeframe: z.enum(EVENT_TIMEFRAMES).default("all"),
    // No defaults here on purpose: the public listing wants soonest-first by
    // startDate, the admin listing wants newest-created first. A schema default
    // would always win over the handler's `??` and silently impose one of them
    // on both. Each handler applies its own.
    sortBy: z.enum(["startDate", "createdAt", "title", "views"]).optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
  }),
});

export type CreateEventDTO = z.infer<typeof createEventSchema>["body"];
export type UpdateEventDTO = z.infer<typeof updateEventSchema>["body"];
export type ListEventsQueryDTO = z.infer<typeof listEventsQuerySchema>["query"];
