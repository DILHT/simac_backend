import { z } from "zod";
import { NEWS_STATUSES, NEWS_CATEGORIES } from "@/types/news.types";

const objectIdField = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

const titleField = z
  .string()
  .trim()
  .min(1, "Title is required")
  .max(200, "Title cannot exceed 200 characters");

const contentField = z
  .string()
  .min(1, "Content is required")
  .max(50_000, "Content cannot exceed 50,000 characters");

const excerptField = z
  .string()
  .trim()
  .max(500, "Excerpt cannot exceed 500 characters")
  .optional();

// Link only — no upload. Empty string is allowed so an admin can clear it;
// the controller normalises "" (and any non-YouTube URL) to null.
const videoField = z
  .url("Must be a valid URL")
  .trim()
  .optional()
  .or(z.literal(""));

export const createNewsSchema = z.object({
  body: z.object({
    title: titleField,
    content: contentField,
    excerpt: excerptField,
    video: videoField,
    category: z.enum(NEWS_CATEGORIES).optional(),
    status: z.enum(NEWS_STATUSES).optional(),
  }),
});

export const updateNewsSchema = z.object({
  body: z
    .object({
      title: titleField.optional(),
      content: contentField.optional(),
      excerpt: excerptField,
      video: videoField,
      category: z.enum(NEWS_CATEGORIES).optional(),
      status: z.enum(NEWS_STATUSES).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided to update",
    }),
  params: z.object({ id: objectIdField }),
});

export const newsIdSchema = z.object({
  params: z.object({ id: objectIdField }),
});

export const newsSlugSchema = z.object({
  params: z.object({
    slug: z.string().trim().min(1).regex(/^[a-z0-9-]+$/, "Invalid slug format"),
  }),
});

export const listNewsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    category: z.enum(NEWS_CATEGORIES).optional(),
    search: z.string().trim().optional(),
    status: z.enum(NEWS_STATUSES).optional(),
    sortBy: z
      .enum(["publishedAt", "createdAt", "title", "views"])
      .default("publishedAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  }),
});

export type CreateNewsDTO = z.infer<typeof createNewsSchema>["body"];
export type UpdateNewsDTO = z.infer<typeof updateNewsSchema>["body"];
export type ListNewsQueryDTO = z.infer<typeof listNewsQuerySchema>["query"];