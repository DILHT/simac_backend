import { z } from "zod";

const productImageSchema = z.object({
  url: z.string().min(1, "Image URL is required"),
  isPrimary: z.boolean().optional(),
  alt: z.string().nullable().optional(),
});

// Coerces string numbers from multipart; still accepts actual numbers from JSON.
const coerceNonnegative = z.coerce.number().nonnegative();

// Same but nullable — empty string and null both map to null.
const coerceNonnegativeNullable = z.preprocess(
  (val) => (val === "" || val === undefined ? undefined : val === null ? null : val),
  z.coerce.number().nonnegative().nullable().optional(),
);

// Handles "true"/"false" strings from multipart as well as actual booleans from JSON.
const coerceBool = z.preprocess(
  (val) => {
    if (val === undefined || val === null || val === "") return undefined;
    if (typeof val === "boolean") return val;
    return val === "true" || val === "1";
  },
  z.boolean().optional(),
);

// Handles repeated multipart fields (array) and single-value multipart fields (string).
const coerceStringArray = z.preprocess(
  (val) => {
    if (val === undefined || val === null) return undefined;
    return Array.isArray(val) ? val : [val];
  },
  z.array(z.string()).optional(),
);

// Accepts an array of image objects (JSON request) or a JSON-encoded string (multipart).
// File-based images are added by the controller after Cloudinary upload and bypass this field.
const imagesField = z.preprocess(
  (val) => {
    if (val === undefined || val === null) return undefined;
    if (Array.isArray(val)) return val;
    if (typeof val === "string") {
      try {
        return JSON.parse(val);
      } catch {
        return undefined;
      }
    }
    return undefined;
  },
  z.array(productImageSchema).optional(),
);

export const createProductSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, "Product name must be at least 2 characters")
      .max(200, "Product name cannot exceed 200 characters"),
    slug: z.string().trim().min(1).optional(),
    sku: z.string().trim().min(1, "Product SKU is required"),
    description: z
      .string()
      .trim()
      .min(10, "Product description must be at least 10 characters")
      .max(300, "Product description cannot exceed 300 characters"),
    price: coerceNonnegative,
    costPrice: coerceNonnegativeNullable,
    currency: z.string().trim().optional(),
    images: imagesField,
    categories: coerceStringArray,
    tags: coerceStringArray,
    stockQty: z.preprocess(
      (val) => (val === "" || val === undefined ? undefined : val),
      z.coerce.number().nonnegative().optional(),
    ),
    lowStockThreshold: z.preprocess(
      (val) => (val === "" || val === undefined ? undefined : val),
      z.coerce.number().nonnegative().optional(),
    ),
    trackStock: coerceBool,
    isFeatured: coerceBool,
    status: z.enum(["draft", "active", "archived"]).optional(),
  }),
});

export const updateProductSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(200).optional(),
    sku: z.string().trim().min(1).optional(),
    description: z.string().trim().min(10).max(300).optional(),
    price: z.preprocess(
      (val) => (val === "" || val === undefined ? undefined : val),
      z.coerce.number().nonnegative().optional(),
    ),
    costPrice: coerceNonnegativeNullable,
    currency: z.string().trim().optional(),
    images: imagesField,
    categories: coerceStringArray,
    tags: coerceStringArray,
    stockQty: z.preprocess(
      (val) => (val === "" || val === undefined ? undefined : val),
      z.coerce.number().nonnegative().optional(),
    ),
    lowStockThreshold: z.preprocess(
      (val) => (val === "" || val === undefined ? undefined : val),
      z.coerce.number().nonnegative().optional(),
    ),
    trackStock: coerceBool,
    isFeatured: coerceBool,
    status: z.enum(["draft", "active", "archived"]).optional(),
  }),
  params: z.object({
    id: z.string().trim().min(1, "Product id is required"),
  }),
});

export type CreateProductDTO = z.infer<typeof createProductSchema>["body"];
export type UpdateProductDTO = z.infer<typeof updateProductSchema>["body"];
