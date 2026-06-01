import { z } from "zod";

const parentField = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => v || null);

export const createCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, "Category name is required"),
    slug: z.string().trim().min(1).optional(),
    description: z.string().trim().optional(),
    parent: parentField,
    isActive: z.boolean().optional(),
  }),
});

export const updateCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).optional(),
    slug: z.string().trim().min(1).optional(),
    description: z.string().trim().optional(),
    parent: parentField,
    isActive: z.boolean().optional(),
  }),
  params: z.object({
    id: z.string().min(1, "Category id is required"),
  }),
});

export type CreateCategoryDTO = z.infer<typeof createCategorySchema>["body"];
export type UpdateCategoryDTO = z.infer<typeof updateCategorySchema>["body"];
