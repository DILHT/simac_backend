import { z } from "zod";

export const createRoleSchema = z.object({
  body: z.object({
    name: z.string().min(1, "Role name is required"),
    description: z.string().optional().nullable(),
    permissions: z.array(z.string()).optional(),
    isActive: z.boolean().optional(),
  }),
  params: z.object({}).optional(),
  query: z.object({}).optional(),
});

export const updateRoleSchema = z.object({
  body: z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional().nullable(),
    permissions: z.array(z.string()).optional(),
    isActive: z.boolean().optional(),
  }),
  params: z.object({
    id: z.string().min(1, "Role id is required"),
  }),
  query: z.object({}).optional(),
});

export type CreateRoleDTO = z.infer<typeof createRoleSchema>["body"];
export type UpdateRoleDTO = z.infer<typeof updateRoleSchema>["body"];
