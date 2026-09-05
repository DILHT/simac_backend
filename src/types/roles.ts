/**
 * Single source of truth for roles. Import from here rather than writing role
 * strings inline — they were previously duplicated across the model, the auth
 * middleware, five route files and three validation schemas.
 */

export const ROLES = {
  ADMIN: "admin",
  MANAGER: "manager",
  STAFF: "staff",
  CUSTOMER: "customer",
  STUDENT: "student",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ALL_ROLES = Object.values(ROLES) as [Role, ...Role[]];

/** Staff and above — may reach the admin panel at all. */
export const STAFF_ROLES = [ROLES.ADMIN, ROLES.MANAGER, ROLES.STAFF] as const;

/** Settings, user administration and moderation. Excludes plain staff. */
export const MANAGEMENT_ROLES = [ROLES.ADMIN, ROLES.MANAGER] as const;

/** Assignable by invite — never ADMIN. */
export const INVITABLE_ROLES = [
  ROLES.MANAGER,
  ROLES.STAFF,
  ROLES.CUSTOMER,
  ROLES.STUDENT,
] as [Role, ...Role[]];

export const isManagement = (role: string): boolean =>
  (MANAGEMENT_ROLES as readonly string[]).includes(role);
