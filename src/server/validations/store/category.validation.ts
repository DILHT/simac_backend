import { z } from "zod";

export const createCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, "Category name is required").trim(),
    slug: z.string().trim().min(1, "Category slug is required"),
    description: z.string().trim().optional(),
    isActive: z.boolean().optional(),
  }),
});

export const updateCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).optional(),
    slug: z.string().trim().min(1).optional(),
    description: z.string().trim().optional(),
    isActive: z.boolean().optional(),
  }),
  params: z.object({
    id: z.string().min(1, "Category id is required"),
  }),
});

export type CreateCategoryDTO = z.infer<typeof createCategorySchema>["body"];
export type UpdateCategoryDTO = z.infer<typeof updateCategorySchema>["body"];
