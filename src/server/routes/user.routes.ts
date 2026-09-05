import { Router } from "express";

import {
  activityLogQuerySchema,
  createActivityLogSchema,
  createPermissionSchema,
  createRoleSchema,
  createUserSchema,
  updatePermissionSchema,
  updateRoleSchema,
  updateUserSchema,
} from "../validations/user";
import {
  createActivityLog,
  getActivityLogById,
  getActivityLogs,
  getActivityLogsByUser,
} from "../controllers/user/activity-log.controller";
import {
  createUser,
  deleteUser,
  getUserById,
  getUsers,
  updateUser,
  updateUserRole,
} from "../controllers/user/user.controller";
import { requireAdmin, requireStaff } from "../middleware/auth.middleware";
import { validateRequest } from "../middleware/validate-request";
import { asyncHandler } from "../utils/asyncHandler";
import { uploadSingle } from "../middleware/upload";
import { idSchema } from "../validations/common/id.validation";
import {
  createPermission,
  deletePermission,
  getPermissionById,
  getPermissions,
  updatePermission,
} from "../controllers/user/permission.controller";
import {
  createRole,
  deleteRole,
  getRoleById,
  getRoles,
  updateRole,
} from "../controllers/user/role.controller";
import { updateUserRoleSchema } from "../validations/user/user.validation";

const userRouter = Router();

/**
 * EVERY route in this router is privileged — it exposes the user table, the
 * audit trail, and the role/permission definitions. Nothing here is public.
 *
 * Reads are staff-and-above; anything that mutates a user, role or permission
 * is admin-only.
 */

// Activity logs — reading the audit trail is staff; writing entries is admin.
userRouter.get(
  "/activity-logs",
  ...requireStaff,
  validateRequest(activityLogQuerySchema),
  asyncHandler(getActivityLogs),
);
userRouter.get(
  "/activity-logs/:id",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(getActivityLogById),
);
userRouter.post(
  "/activity-logs",
  ...requireAdmin,
  validateRequest(createActivityLogSchema),
  asyncHandler(createActivityLog),
);

// Users
userRouter.get("/users", ...requireStaff, asyncHandler(getUsers));
userRouter.get(
  "/users/:id",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(getUserById),
);
userRouter.get(
  "/users/:id/activity-logs",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(getActivityLogsByUser),
);
userRouter.post(
  "/users",
  ...requireAdmin,
  uploadSingle("avatar"),
  validateRequest(createUserSchema),
  asyncHandler(createUser),
);
userRouter.patch(
  "/users/:id",
  ...requireAdmin,
  uploadSingle("avatar"),
  validateRequest(updateUserSchema),
  asyncHandler(updateUser),
);
// Privilege changes are deliberately a separate, admin-only endpoint so that
// role/status can never ride along on a profile edit.
userRouter.patch(
  "/users/:id/role",
  ...requireAdmin,
  validateRequest(updateUserRoleSchema),
  asyncHandler(updateUserRole),
);
userRouter.delete(
  "/users/:id",
  ...requireAdmin,
  validateRequest(idSchema),
  asyncHandler(deleteUser),
);

// Permissions
userRouter.get("/permissions", ...requireStaff, asyncHandler(getPermissions));
userRouter.get(
  "/permissions/:id",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(getPermissionById),
);
userRouter.post(
  "/permissions",
  ...requireAdmin,
  validateRequest(createPermissionSchema),
  asyncHandler(createPermission),
);
userRouter.put(
  "/permissions/:id",
  ...requireAdmin,
  validateRequest(updatePermissionSchema),
  asyncHandler(updatePermission),
);
userRouter.delete(
  "/permissions/:id",
  ...requireAdmin,
  validateRequest(idSchema),
  asyncHandler(deletePermission),
);

// Roles
userRouter.get("/roles", ...requireStaff, asyncHandler(getRoles));
userRouter.get(
  "/roles/:id",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(getRoleById),
);
userRouter.post(
  "/roles",
  ...requireAdmin,
  validateRequest(createRoleSchema),
  asyncHandler(createRole),
);
userRouter.put(
  "/roles/:id",
  ...requireAdmin,
  validateRequest(updateRoleSchema),
  asyncHandler(updateRole),
);
userRouter.delete(
  "/roles/:id",
  ...requireAdmin,
  validateRequest(idSchema),
  asyncHandler(deleteRole),
);

export default userRouter;
