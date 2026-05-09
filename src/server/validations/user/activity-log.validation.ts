import { z } from "zod";

export const createActivityLogSchema = z.object({
  body: z.object({
    actor: z.string().trim().optional().nullable(),
    actorName: z.string().trim().optional().nullable(),
    actorRole: z.string().trim().optional().nullable(),
    action: z.string().trim().min(1, "Action is required"),
    resource: z.string().trim().min(1, "Resource is required"),
    resourceId: z.string().trim().optional().nullable(),
    description: z.string().trim().min(1, "Description is required"),
    metadata: z.record(z.string(), z.unknown()).optional(),
    ipAddress: z.string().trim().optional().nullable(),
    userAgent: z.string().trim().optional().nullable(),
    success: z.boolean().optional(),
    statusCode: z.number().int().optional().nullable(),
    errorMessage: z.string().trim().optional().nullable(),
  }),
});

export const activityLogQuerySchema = z.object({
  query: z.object({
    actor: z.string().trim().optional(),
    action: z.string().trim().optional(),
    resource: z.string().trim().optional(),
    success: z.enum(["true", "false"]).optional(),
    startDate: z.string().trim().optional(),
    endDate: z.string().trim().optional(),
  }),
});

export type CreateActivityLogDTO = z.infer<
  typeof createActivityLogSchema
>["body"];

export type ActivityLogQueryDTO = z.infer<
  typeof activityLogQuerySchema
>["query"];
