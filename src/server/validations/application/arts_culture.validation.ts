import { z } from "zod";
import { ageBetween, basePersonSchema } from "./base.validation";

export const createArtsCultureApplicationSchema = z.object({
  body: z
    .object({
      ...basePersonSchema,
      city: z.string().trim().min(2, "City is required"),
      coursePreference: z.enum(["dance", "visual_arts", "textile"], {
        error: "Select a course preference",
      }),
      primaryInterest: z
        .array(z.enum(["perf", "teach", "exhibit"]))
        .min(1, "Select at least one interest"),
      experience: z
        .string()
        .trim()
        .max(500, "Keep it under 500 characters")
        .optional(),
    })
    .superRefine((data, ctx) => {
      if (!ageBetween(data.dateOfBirth, 15, 100)) {
        ctx.addIssue({
          code: "custom",
          message: "You must be between 15 and 100 years old",
          path: ["dateOfBirth"],
        });
      }
    }),
});

export type CreateArtsCultureApplicationDTO = z.infer<
  typeof createArtsCultureApplicationSchema
>["body"];
