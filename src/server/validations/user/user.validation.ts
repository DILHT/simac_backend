import { z } from "zod";

export const createUserSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(1, "First Name is required"),
    lastName: z.string().trim().min(1, "Last Name is required"),
    email: z.email("Invalid email address").trim(),
    role: z.enum(["admin", "manager", "staff", "customer", "student"], {
      error: "Role must be admin, manager, staff, or customer",
    }),
    phone: z.string().trim().optional().nullable(),
    avatar: z.url("Invalid avatar URL").optional().nullable(),
  }),
});

/**
 * Profile fields only.
 *
 * SECURITY: role, status and isActive are deliberately NOT accepted here. This
 * schema feeds a `$set` of the whole body, so anything listed becomes directly
 * settable by whoever can reach PATCH /users/:id. Privilege changes go through
 * updateUserRoleSchema on the admin-only endpoint instead.
 */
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

/** Admin-only privilege changes — separate endpoint, separate guard. */
export const updateUserRoleSchema = z.object({
  body: z
    .object({
      role: z
        .enum(["admin", "manager", "staff", "customer", "student"])
        .optional(),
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
