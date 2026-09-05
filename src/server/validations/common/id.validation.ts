import { z } from "zod";

export const idSchema = z.object({
  body: z.object({}).optional(),
  params: z.object({
    id: z
      .string()
      .min(1, "Id is required")
      .regex(/^[a-f\d]{24}$/i, "Invalid id format"),
  }),
  query: z.object({}).optional(),
});
