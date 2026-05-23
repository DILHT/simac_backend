import { z } from "zod";

export const createVolunteerSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(1, "Full name is required"),
    email: z
      .string()
      .trim()
      .min(1, "Email is required")
      .email("Valid email is required"),
    phone: z.string().trim().min(1, "Phone number is required"),
    areaOfExpertise: z.string().trim().min(1, "Area of expertise is required"),
    reason: z.string().trim().min(1, "Reason is required"),
    availability: z.string().trim().optional().nullable(),
    skills: z.array(z.string().trim()).optional(),
  }),
});

export const updateVolunteerSchema = z.object({
  body: z.object({
    status: z
      .enum([
        "pending",
        "under_review",
        "approved",
        "active",
        "rejected",
        "inactive",
      ])
      .optional(),
    notes: z.string().trim().optional().nullable(),
    assignedArea: z.string().trim().optional().nullable(),
    reviewedAt: z.coerce.date().optional().nullable(),
  }),
  params: z.object({
    id: z.string().trim().min(1, "Volunteer id is required"),
  }),
});

export type CreateVolunteerDTO = z.infer<typeof createVolunteerSchema>["body"];
export type UpdateVolunteerDTO = z.infer<typeof updateVolunteerSchema>["body"];
