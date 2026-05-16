import { z } from "zod";

const productImageSchema = z.object({
  url: z.string().min(1, "Image URL is required"),
  isPrimary: z.boolean().optional(),
  alt: z.string().nullable().optional(),
});

export const createProductSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, "Product name must be at least 2 characters").max(200, "Product name cannot exceed 200 characters"),
    slug: z.string().trim().min(1).optional(),
    sku: z.string().trim().min(1, "Product SKU is required"),
    description: z.string().trim().min(10, "Product description must be at least 10 characters").max(300, "Product description cannot exceed 300 characters"),
    price: z.number().nonnegative("Product price cannot be negative"),
    costPrice: z.number().nonnegative().optional().nullable(),
    currency: z.string().trim().optional(),
    images: z.array(productImageSchema).optional(),
    categories: z.array(z.string()).optional(),
    tags: z.array(z.string()).optional(),
    stockQty: z.number().nonnegative().optional(),
    lowStockThreshold: z.number().nonnegative().optional(),
    trackStock: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    status: z.enum(["draft", "active", "archived"]).optional(),
  }),
});

export const updateProductSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(200).optional(),
    sku: z.string().trim().min(1).optional(),
    description: z.string().trim().min(10).max(300).optional(),
    price: z.number().nonnegative().optional(),
    costPrice: z.number().nonnegative().optional().nullable(),
    currency: z.string().trim().optional(),
    images: z.array(productImageSchema).optional(),
    categories: z.array(z.string()).optional(),
    tags: z.array(z.string()).optional(),
    stockQty: z.number().nonnegative().optional(),
    lowStockThreshold: z.number().nonnegative().optional(),
    trackStock: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    status: z.enum(["draft", "active", "archived"]).optional(),
  }),
  params: z.object({
    id: z.string().trim().min(1, "Product id is required"),
  }),
});

export type CreateProductDTO = z.infer<typeof createProductSchema>["body"];
export type UpdateProductDTO = z.infer<typeof updateProductSchema>["body"];
