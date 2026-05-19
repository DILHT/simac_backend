import { z } from "zod";
import { ageBetween, basePersonSchema } from "./base.validation";

export const createMusicApplicationSchema = z.object({
  body: z
    .object({
      ...basePersonSchema,
      primaryInstrument: z.enum(
        ["piano", "guitar", "violin", "drums", "voice"],
        {
          error: "Please select an instrument",
        },
      ),
      skillLevel: z.enum(["beginner", "intermediate", "advanced"], {
        error: "Please select your skill level",
      }),
      ownInstrument: z.enum(["yes", "no"], {
        error: "Please select an option",
      }),
      preferredTrack: z.enum(
        ["performance", "production", "theory", "composition"],
        { error: "Please select a program track" },
      ),
      motivation: z
        .string()
        .trim()
        .min(15, "Please tell us why you want to join the academy")
        .max(500, "Motivation cannot exceed 500 characters"),
    })
    .superRefine((data, ctx) => {
      if (!ageBetween(data.dateOfBirth, 10, 100)) {
        ctx.addIssue({
          code: "custom",
          message: "Applicants must be between 10 and 100 years old",
          path: ["dateOfBirth"],
        });
      }
    }),
});

export type CreateMusicApplicationDTO = z.infer<
  typeof createMusicApplicationSchema
>["body"];
