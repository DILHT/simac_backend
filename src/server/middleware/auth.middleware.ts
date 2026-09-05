import type { Request, Response, NextFunction } from "express";
import { Types } from "mongoose";
import { ApiError } from "@/server/utils/ApiError";
import { verifyAccessToken } from "@/server/utils/jwt";
import { COOKIE_NAMES } from "@/server/utils/cookies";
import { ROLES, STAFF_ROLES, MANAGEMENT_ROLES } from "@/types/roles";
import { permissionsFor, type Permission } from "@/types/permissions";

/**
 * requireAuth — reads access token from cookie, verifies, attaches req.user.
 *
 * Does NOT query the DB. For most requests this is fine; if you need fresh
 * user data, query in the controller. Skipping the DB hit on every request
 * is the whole point of stateless JWT auth.
 */
export const requireAuth = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const token = req.cookies?.[COOKIE_NAMES.ACCESS];

  if (!token || typeof token !== "string") {
    return next(new ApiError(401, "Authentication required"));
  }

  const payload = verifyAccessToken(token);
  if (!payload) {
    return next(new ApiError(401, "Invalid or expired session"));
  }

  // Sanity check the sub claim is a valid ObjectId
  if (!Types.ObjectId.isValid(payload.sub)) {
    return next(new ApiError(401, "Invalid session"));
  }

  req.user = {
    id: payload.sub,
    _id: new Types.ObjectId(payload.sub),
    role: payload.role,
  };

  next();
};

/**
 * requireRole — authorize by role.
 *
 * Usage:  router.get("/admin/x", requireAuth, requireRole("admin"), handler)
 *         router.get("/staff/x", requireAuth, requireRole("admin", "manager", "staff"), handler)
 *
 * Must run AFTER requireAuth.
 */
export const requireRole =
  (...allowed: string[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required"));
    }
    if (!allowed.includes(req.user.role)) {
      return next(
        new ApiError(403, "You do not have permission to perform this action"),
      );
    }
    next();
  };

/**
 * requirePermission — authorize by capability rather than by role name.
 *
 * The role on the token expands to its permission set in memory via
 * ROLE_PERMISSIONS, so this costs no DB lookup and needs nothing extra in the
 * token. Requires ALL listed permissions.
 *
 * Runs after requireAuth, and is layered behind a role guard so a mistake here
 * fails closed rather than opening a route up.
 */
export const requirePermission =
  (...required: Permission[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required"));
    }
    const held = permissionsFor(req.user.role);
    if (!required.every((p) => held.includes(p))) {
      return next(
        new ApiError(403, "You do not have permission to perform this action"),
      );
    }
    next();
  };

/**
 * Convenience wrapper for the most common case: admin-only.
 */
export const requireAdmin = [requireAuth, requireRole(ROLES.ADMIN)];

/**
 * Staff and above (admin, manager, staff).
 */
export const requireStaff = [requireAuth, requireRole(...STAFF_ROLES)];

/**
 * Admin and manager — for settings, user administration and moderation.
 * Deliberately excludes plain staff.
 */
export const requireManagement = [
  requireAuth,
  requireRole(...MANAGEMENT_ROLES),
];