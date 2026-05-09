import { z } from "zod";

export const createInventorySchema = z.object({
  body: z.object({
    product: z.string().trim().min(1, "Product is required"),
    quantity: z.number().nonnegative("Quantity cannot be negative"),
    lowStockThreshold: z.number().nonnegative().optional(),
    status: z.enum(["in_stock", "low_stock", "out_of_stock"]).optional(),
  }),
});

export const updateInventorySchema = z.object({
  body: z.object({
    quantity: z.number().nonnegative().optional(),
    lowStockThreshold: z.number().nonnegative().optional(),
    status: z.enum(["in_stock", "low_stock", "out_of_stock"]).optional(),
  }),
  params: z.object({
    id: z.string().min(1, "Inventory id is required"),
  }),
});

export type CreateInventoryDTO = z.infer<typeof createInventorySchema>["body"];
export type UpdateInventoryDTO = z.infer<typeof updateInventorySchema>["body"];
