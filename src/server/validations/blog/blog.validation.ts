import { z } from "zod";
import { BLOG_STATUSES } from "@/types/blog.types";

/**
 * Blog validation schemas — Tony's pattern: wrap { body, params?, query? },
 * export DTOs via z.infer<typeof X>["body"].
 */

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

const tagsField = z
  .array(z.string().trim().min(1).max(40))
  .max(20, "Cannot have more than 20 tags");

// ─── Create ──────────────────────────────────────────────────────
export const createBlogSchema = z.object({
  body: z.object({
    title: titleField,
    content: contentField,
    excerpt: excerptField,
    tags: tagsField.optional(),
    status: z.enum(BLOG_STATUSES).optional(),
  }),
});

// ─── Update ──────────────────────────────────────────────────────
export const updateBlogSchema = z.object({
  body: z
    .object({
      title: titleField.optional(),
      content: contentField.optional(),
      excerpt: excerptField,
      tags: tagsField.optional(),
      status: z.enum(BLOG_STATUSES).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided to update",
    }),
  params: z.object({ id: objectIdField }),
});

// ─── ID-only ops (delete, publish, unpublish, admin get) ─────────
export const blogIdSchema = z.object({
  params: z.object({ id: objectIdField }),
});

// ─── Slug-only (public get) ──────────────────────────────────────
export const blogSlugSchema = z.object({
  params: z.object({
    slug: z
      .string()
      .trim()
      .min(1)
      .regex(/^[a-z0-9-]+$/, "Invalid slug format"),
  }),
});

// ─── List queries ────────────────────────────────────────────────
export const listBlogsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    tag: z.string().trim().optional(),
    search: z.string().trim().optional(),
    status: z.enum(BLOG_STATUSES).optional(),
    sortBy: z
      .enum(["publishedAt", "createdAt", "title", "views"])
      .default("publishedAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  }),
});

// ─── DTOs ────────────────────────────────────────────────────────
export type CreateBlogDTO = z.infer<typeof createBlogSchema>["body"];
export type UpdateBlogDTO = z.infer<typeof updateBlogSchema>["body"];
export type ListBlogsQueryDTO = z.infer<typeof listBlogsQuerySchema>["query"];