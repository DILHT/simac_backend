import { z } from "zod";

const VOLUNTEER_STATUSES = [
  "pending",
  "under_review",
  "approved",
  "active",
  "rejected",
  "inactive",
] as const;

const idParam = z.object({
  id: z.string().trim().min(1, "Volunteer id is required"),
});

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

export const volunteerListQuerySchema = z.object({
  query: z.object({
    status: z.enum(VOLUNTEER_STATUSES).optional(),
    search: z.string().trim().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
  }),
});

export const approveVolunteerSchema = z.object({
  body: z.object({
    notes: z.string().trim().optional().nullable(),
  }),
  params: idParam,
});

export const rejectVolunteerSchema = z.object({
  body: z.object({
    notes: z.string().trim().optional().nullable(),
  }),
  params: idParam,
});

export const activateVolunteerSchema = z.object({
  body: z.object({
    assignedArea: z.string().trim().optional().nullable(),
    notes: z.string().trim().optional().nullable(),
  }),
  params: idParam,
});

export const updateVolunteerNotesSchema = z.object({
  body: z.object({
    notes: z.string().trim().optional().nullable(),
    assignedArea: z.string().trim().optional().nullable(),
  }),
  params: idParam,
});

export type CreateVolunteerDTO = z.infer<typeof createVolunteerSchema>["body"];
export type VolunteerListQueryDTO = z.infer<typeof volunteerListQuerySchema>["query"];
export type ApproveVolunteerDTO = z.infer<typeof approveVolunteerSchema>["body"];
export type RejectVolunteerDTO = z.infer<typeof rejectVolunteerSchema>["body"];
export type ActivateVolunteerDTO = z.infer<typeof activateVolunteerSchema>["body"];
export type UpdateVolunteerNotesDTO = z.infer<typeof updateVolunteerNotesSchema>["body"];
