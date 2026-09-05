import { z } from "zod";

/**
 * Settings validation.
 *
 * Two update paths:
 *   1. updateSettings — patch the known typed fields
 *   2. setCustomSetting / deleteCustomSetting — manage the flexible custom map
 *
 * URL fields use a lenient check (optional, allow empty string to clear).
 */

const urlOrEmpty = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || /^https?:\/\/.+/.test(v), {
    message: "Must be a valid URL or empty",
  })
  .optional();

export const updateSettingsSchema = z.object({
  body: z
    .object({
      siteName: z.string().trim().min(1).max(120).optional(),
      tagline: z.string().trim().max(200).optional(),
      contactEmail: z
        .string()
        .trim()
        .toLowerCase()
        .email("Invalid email")
        .or(z.literal(""))
        .optional(),
      contactPhone: z.string().trim().max(40).optional(),
      address: z.string().trim().max(300).optional(),
      aboutShort: z.string().trim().max(1000).optional(),
      socialLinks: z
        .object({
          facebook: urlOrEmpty,
          twitter: urlOrEmpty,
          instagram: urlOrEmpty,
          linkedin: urlOrEmpty,
          youtube: urlOrEmpty,
          tiktok: urlOrEmpty,
        })
        .optional(),
      maintenanceMode: z.coerce.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided to update",
    }),
});

export const setCustomSettingSchema = z.object({
  body: z.object({
    key: z
      .string()
      .trim()
      .min(1, "Key is required")
      .max(60)
      .regex(/^[a-zA-Z0-9_.-]+$/, "Key may only contain letters, numbers, _ . -"),
    value: z.string().max(2000),
  }),
});

export const deleteCustomSettingSchema = z.object({
  params: z.object({
    key: z.string().trim().min(1).max(60),
  }),
});

export type UpdateSettingsDTO = z.infer<typeof updateSettingsSchema>["body"];
export type SetCustomSettingDTO = z.infer<typeof setCustomSettingSchema>["body"];