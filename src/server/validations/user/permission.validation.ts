import { z } from "zod";

export const createPermissionSchema = z.object({
  body: z.object({
    key: z.string().min(1, "Permission key is required"),
    label: z.string().min(1, "Permission label is required"),
    resource: z.string().min(1, "Permission resource is required"),
    description: z.string().optional().nullable(),
    isActive: z.boolean().optional(),
  }),
  params: z.object({}).optional(),
  query: z.object({}).optional(),
});

export const updatePermissionSchema = z.object({
  body: z.object({
    key: z.string().min(1).optional(),
    label: z.string().min(1).optional(),
    resource: z.string().min(1).optional(),
    description: z.string().optional().nullable(),
    isActive: z.boolean().optional(),
  }),
  params: z.object({
    id: z.string().min(1, "Permission id is required"),
  }),
  query: z.object({}).optional(),
});

export type CreatePermissionDTO = z.infer<
  typeof createPermissionSchema
>["body"];
export type UpdatePermissionDTO = z.infer<
  typeof updatePermissionSchema
>["body"];
