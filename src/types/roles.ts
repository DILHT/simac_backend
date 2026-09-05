/**
 * Roles — the single source of truth.
 *
 * These strings were previously duplicated across the user model, the auth
 * middleware, five route files and three validation schemas. Adding a role meant
 * editing string literals in a dozen places, and missing one is exactly how an
 * authorization gap ships. Import from here instead of writing "admin" inline.
 */

export const ROLES = {
  ADMIN: "admin",
  MANAGER: "manager",
  STAFF: "staff",
  CUSTOMER: "customer",
  STUDENT: "student",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

/** Every valid role. Used by the mongoose enum and the zod schemas. */
export const ALL_ROLES = Object.values(ROLES) as [Role, ...Role[]];

/**
 * Roles that may reach the admin panel at all.
 * Anything staff-and-above: catalogue, content, applications, community records.
 */
export const STAFF_ROLES = [ROLES.ADMIN, ROLES.MANAGER, ROLES.STAFF] as const;

/**
 * Roles trusted with settings, user administration and moderation.
 * Deliberately excludes plain staff.
 */
export const MANAGEMENT_ROLES = [ROLES.ADMIN, ROLES.MANAGER] as const;

/** Roles an admin may assign when inviting a user — never ADMIN via invite. */
export const INVITABLE_ROLES = [
  ROLES.MANAGER,
  ROLES.STAFF,
  ROLES.CUSTOMER,
  ROLES.STUDENT,
] as [Role, ...Role[]];

/** True when the role may moderate content and manage users. */
export const isManagement = (role: string): boolean =>
  (MANAGEMENT_ROLES as readonly string[]).includes(role);
