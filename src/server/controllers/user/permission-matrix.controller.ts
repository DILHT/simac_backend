import type { Request, Response } from "express";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { sendResponse } from "@/server/utils/ApiResponse";
import { ALL_ROLES } from "@/types/roles";
import {
  PERMISSIONS,
  PERMISSION_GROUPS,
  ROLE_PERMISSIONS,
  type Permission,
} from "@/types/permissions";

/**
 * GET /api/v1/user-management/permissions-matrix
 *
 * Read-only view of who can do what. The mapping lives in code, so this is the
 * authoritative source the middleware itself enforces — there is nothing to
 * edit here, and the UI says so.
 */
export const getPermissionMatrix = asyncHandler(
  async (_req: Request, res: Response) => {
    const grouped = new Set(PERMISSION_GROUPS.flatMap((g) => g.permissions));
    const ungrouped = (Object.values(PERMISSIONS) as Permission[]).filter(
      (p) => !grouped.has(p),
    );

    // A permission added to PERMISSIONS but not to a group would otherwise be
    // invisible in the panel. Surface it rather than silently dropping it.
    const groups = ungrouped.length
      ? [...PERMISSION_GROUPS, { group: "Other", permissions: ungrouped }]
      : PERMISSION_GROUPS;

    return sendResponse(res, {
      statusCode: 200,
      message: "Permission matrix fetched successfully",
      data: {
        roles: ALL_ROLES,
        groups,
        matrix: ROLE_PERMISSIONS,
        editable: false,
      },
    });
  },
);
