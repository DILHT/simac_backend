import { z } from "zod";

export const createReviewSchema = z.object({
  body: z.object({
    rating: z
      .number()
      .int("Rating must be a whole number")
      .min(1, "Rating must be at least 1")
      .max(5, "Rating cannot exceed 5"),
    comment: z
      .string()
      .trim()
      .min(10, "Comment must be at least 10 characters")
      .max(1000, "Comment cannot exceed 1000 characters"),
  }),
  params: z.object({
    id: z.string().trim().min(1, "Product id is required"),
  }),
});

export const updateReviewSchema = z.object({
  body: z
    .object({
      rating: z.number().int().min(1).max(5).optional(),
      comment: z.string().trim().min(10).max(1000).optional(),
    })
    .refine((data) => data.rating !== undefined || data.comment !== undefined, {
      message: "At least one field (rating or comment) must be provided",
    }),
  params: z.object({
    id: z.string().trim().min(1, "Product id is required"),
    reviewId: z.string().trim().min(1, "Review id is required"),
  }),
});

export const reviewParamsSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, "Product id is required"),
    reviewId: z.string().trim().min(1, "Review id is required"),
  }),
});

export type CreateReviewDTO = z.infer<typeof createReviewSchema>["body"];
export type UpdateReviewDTO = z.infer<typeof updateReviewSchema>["body"];
