import { z } from "zod";
import { GALLERY_CATEGORIES } from "@/types/gallery.types";

const objectIdField = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

// For multipart uploads, text fields arrive as strings — keep validation simple.
export const createGalleryImageSchema = z.object({
  body: z.object({
    title: z.string().trim().min(1, "Title is required").max(150),
    caption: z.string().trim().max(500).optional(),
    album: z.string().trim().max(150).optional(),
    category: z.enum(GALLERY_CATEGORIES).optional(),
    order: z.coerce.number().int().optional(),
  }),
});

export const updateGalleryImageSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(1).max(150).optional(),
      caption: z.string().trim().max(500).optional(),
      album: z.string().trim().max(150).optional(),
      category: z.enum(GALLERY_CATEGORIES).optional(),
      isPublished: z.coerce.boolean().optional(),
      order: z.coerce.number().int().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided to update",
    }),
  params: z.object({ id: objectIdField }),
});

export const galleryIdSchema = z.object({
  params: z.object({ id: objectIdField }),
});

export const listGalleryQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    album: z.string().trim().optional(),
    category: z.enum(GALLERY_CATEGORIES).optional(),
  }),
});

export type CreateGalleryImageDTO = z.infer<typeof createGalleryImageSchema>["body"];
export type UpdateGalleryImageDTO = z.infer<typeof updateGalleryImageSchema>["body"];
export type ListGalleryQueryDTO = z.infer<typeof listGalleryQuerySchema>["query"];