import { z } from "zod";
import { ALL_ROLES } from "@/types/roles";

export const createUserSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(1, "First Name is required"),
    lastName: z.string().trim().min(1, "Last Name is required"),
    email: z.email("Invalid email address").trim(),
    role: z.enum(ALL_ROLES, {
      error: "Role must be admin, manager, staff, or customer",
    }),
    phone: z.string().trim().optional().nullable(),
    avatar: z.url("Invalid avatar URL").optional().nullable(),
  }),
});

export const updateUserSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(1).optional(),
    lastName: z.string().trim().min(1).optional(),
    phone: z.string().trim().optional().nullable(),
    avatar: z.url("Invalid avatar URL").optional().nullable(),
  }),
  params: z.object({
    id: z.string().min(1, "User id is required"),
  }),
});

export const updateUserRoleSchema = z.object({
  body: z
    .object({
      role: z.enum(ALL_ROLES).optional(),
      status: z.enum(["pending", "active", "suspended"]).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((b) => Object.keys(b).length > 0, {
      message: "Provide at least one of role, status or isActive",
    }),
  params: z.object({
    id: z.string().min(1, "User id is required"),
  }),
});

export type CreateUserDTO = z.infer<typeof createUserSchema>["body"];
export type UpdateUserDTO = z.infer<typeof updateUserSchema>["body"];
export type UpdateUserRoleDTO = z.infer<typeof updateUserRoleSchema>["body"];
