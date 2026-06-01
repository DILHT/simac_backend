import { z } from "zod";

export const createAffiliateSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(1, "Affiliate name is required"),
      type: z.string().trim().min(1, "Affiliate type is required"),
      logo: z.string().trim().optional().nullable(),
      description: z.string().trim().min(1, "Description is required"),
      collaboration: z
        .string()
        .trim()
        .min(1, "Collaboration details are required"),
      tags: z.array(z.string().trim()).optional(),
      website: z.url("Website must be a valid URL").trim().optional().nullable(),
      email: z.email("Valid email is required").trim().optional().nullable(),
      status: z.enum(["active", "on_hold", "stopped", "archived"]).optional(),
      agreementSummary: z.string().trim().optional().nullable(),
      responsibilities: z.string().trim().optional().nullable(),
      internalNotes: z.string().trim().optional().nullable(),
    })
    .superRefine((data, ctx) => {
      if (
        (data.website === undefined ||
          data.website === null ||
          data.website === "") &&
        (data.email === undefined || data.email === null || data.email === "")
      ) {
        ctx.addIssue({
          code: "custom",
          message: "Either website or email should be provided",
          path: ["website"],
        });
      }
    }),
});

export const updateAffiliateSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).optional(),
    type: z.string().trim().min(1).optional(),
    logo: z.string().trim().optional().nullable(),
    description: z.string().trim().min(1).optional(),
    collaboration: z.string().trim().min(1).optional(),
    tags: z.array(z.string().trim()).optional(),
    website: z
      .string()
      .trim()
      .url("Website must be a valid URL")
      .optional()
      .nullable(),
    email: z
      .string()
      .trim()
      .email("Valid email is required")
      .optional()
      .nullable(),
    status: z.enum(["active", "on_hold", "stopped", "archived"]).optional(),
    agreementSummary: z.string().trim().optional().nullable(),
    responsibilities: z.string().trim().optional().nullable(),
    internalNotes: z.string().trim().optional().nullable(),
  }),
  params: z.object({
    id: z.string().trim().min(1, "Affiliate id is required"),
  }),
});

export type CreateAffiliateDTO = z.infer<typeof createAffiliateSchema>["body"];
export type UpdateAffiliateDTO = z.infer<typeof updateAffiliateSchema>["body"];
