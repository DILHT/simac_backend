import { z } from "zod";

export const createPromotionSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(1, "Promotion title is required"),
      code: z.string().trim().min(1, "Promotion code is required"),
      type: z.enum(["percentage", "fixed", "free_shipping"]),
      value: z.number().nonnegative("Promotion value cannot be negative"),
      minOrderAmount: z.number().nonnegative().optional(),
      maxDiscountAmount: z.number().nonnegative().optional().nullable(),
      appliesToAllProducts: z.boolean().optional(),
      products: z.array(z.string()).optional(),
      categories: z.array(z.string()).optional(),
      isActive: z.boolean().optional(),
      startDate: z.coerce.date({ error: "Start date is required" }),
      endDate: z.coerce.date({ error: "End date is required" }),
    })
    .superRefine((data, ctx) => {
      if (data.endDate <= data.startDate) {
        ctx.addIssue({
          code: "custom",
          message: "End date must be after start date",
          path: ["endDate"],
        });
      }
      if (data.type === "percentage" && data.value > 100) {
        ctx.addIssue({
          code: "custom",
          message: "Percentage discount cannot exceed 100%",
          path: ["value"],
        });
      }
      if (
        data.appliesToAllProducts === false &&
        !data.products?.length &&
        !data.categories?.length
      ) {
        ctx.addIssue({
          code: "custom",
          message:
            "Promotion must target at least one product or category when not applying to all products",
          path: ["appliesToAllProducts"],
        });
      }
    }),
});

export const updatePromotionSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(1).optional(),
      code: z.string().trim().min(1).optional(),
      type: z.enum(["percentage", "fixed", "free_shipping"]).optional(),
      value: z.number().nonnegative().optional(),
      minOrderAmount: z.number().nonnegative().optional(),
      maxDiscountAmount: z.number().nonnegative().optional().nullable(),
      appliesToAllProducts: z.boolean().optional(),
      products: z.array(z.string()).optional(),
      categories: z.array(z.string()).optional(),
      isActive: z.boolean().optional(),
      startDate: z.coerce.date().optional(),
      endDate: z.coerce.date().optional(),
    })
    .superRefine((data, ctx) => {
      if (data.startDate && data.endDate && data.endDate <= data.startDate) {
        ctx.addIssue({
          code: "custom",
          message: "End date must be after start date",
          path: ["endDate"],
        });
      }
      if (
        data.type === "percentage" &&
        data.value !== undefined &&
        data.value > 100
      ) {
        ctx.addIssue({
          code: "custom",
          message: "Percentage discount cannot exceed 100%",
          path: ["value"],
        });
      }
      if (
        data.appliesToAllProducts === false &&
        data.products !== undefined &&
        data.categories !== undefined &&
        !data.products.length &&
        !data.categories.length
      ) {
        ctx.addIssue({
          code: "custom",
          message:
            "Promotion must target at least one product or category when not applying to all products",
          path: ["appliesToAllProducts"],
        });
      }
    }),
  params: z.object({
    id: z.string().trim().min(1, "Promotion id is required"),
  }),
});

export const setPromotionStatusSchema = z.object({
  body: z.object({
    isActive: z.boolean({
      error: (issue) =>
        issue.input === undefined
          ? "isActive is required"
          : "isActive must be a boolean",
    }),
  }),
  params: z.object({
    id: z.string().trim().min(1, "Promotion id is required"),
  }),
});

export const promotionCodeParamSchema = z.object({
  params: z.object({
    code: z.string().trim().min(1, "Promotion code is required"),
  }),
});

export const validatePromotionSchema = z.object({
  body: z.object({
    code: z.string().trim().min(1, "Promotion code is required"),
    items: z
      .array(
        z.object({
          product: z.string().trim().min(1, "Product ID is required"),
          quantity: z
            .number()
            .int()
            .positive("Quantity must be a positive integer"),
        }),
      )
      .min(1, "At least one item is required"),
  }),
});

export type CreatePromotionDTO = z.infer<typeof createPromotionSchema>["body"];
export type UpdatePromotionDTO = z.infer<typeof updatePromotionSchema>["body"];
export type SetPromotionStatusDTO = z.infer<
  typeof setPromotionStatusSchema
>["body"];
export type ValidatePromotionDTO = z.infer<
  typeof validatePromotionSchema
>["body"];
