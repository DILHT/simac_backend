import { z } from "zod";

export const createOrderSchema = z.object({
  body: z.object({
    customerName: z.string().trim().min(1, "Customer name is required"),
    customerEmail: z.email("Customer email is invalid").trim(),
    customerPhone: z.string().trim().min(1, "Customer phone is required"),
    shippingAddress: z.object({
      line1: z.string().trim().min(1, "Address line 1 is required"),
      line2: z.string().trim().optional().nullable(),
      city: z.string().trim().min(1, "City is required"),
      state: z.string().trim().optional().nullable(),
      country: z.string().trim().min(1, "Country is required"),
      postalCode: z.string().trim().optional().nullable(),
    }),
    items: z
      .array(
        z.object({
          product: z.string().trim().min(1, "Product id is required"),
          quantity: z.number().int().positive("Quantity must be at least 1"),
        }),
      )
      .min(1, "Order must contain at least one item"),
    promotionCode: z.string().trim().optional().nullable(),
    notes: z.string().trim().max(1000, "Notes cannot exceed 1000 characters").optional().nullable(),
  }),
});

export const updateOrderSchema = z.object({
  body: z.object({
    paymentStatus: z.enum(["pending", "paid", "failed"]).optional(),
    orderStatus: z
      .enum(["pending", "processing", "completed", "cancelled"])
      .optional(),
    paymentReference: z.string().optional().nullable(),
    notes: z.string().trim().max(1000, "Notes cannot exceed 1000 characters").optional().nullable(),
    cancelledReason: z.string().trim().max(500, "Cancelled reason cannot exceed 500 characters").optional().nullable(),
  }),
  params: z.object({
    id: z.string().trim().min(1, "Order id is required"),
  }),
});

export type CreateOrderDTO = z.infer<typeof createOrderSchema>["body"];
export type UpdateOrderDTO = z.infer<typeof updateOrderSchema>["body"];
