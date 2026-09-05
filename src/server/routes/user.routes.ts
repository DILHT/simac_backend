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
import {
  requireAdmin,
  requireStaff,
  requirePermission,
} from "../middleware/auth.middleware";
import { PERMISSIONS as P } from "@/types/permissions";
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

// Activity logs — reading the audit trail is staff; writing entries is admin.
userRouter.get(
  "/activity-logs",
  ...requireStaff, requirePermission(P.ACTIVITY_LOG_READ),
  validateRequest(activityLogQuerySchema),
  asyncHandler(getActivityLogs),
);
userRouter.get(
  "/activity-logs/:id",
  ...requireStaff, requirePermission(P.ACTIVITY_LOG_READ),
  validateRequest(idSchema),
  asyncHandler(getActivityLogById),
);
userRouter.post(
  "/activity-logs",
  ...requireAdmin, requirePermission(P.ACTIVITY_LOG_CREATE),
  validateRequest(createActivityLogSchema),
  asyncHandler(createActivityLog),
);

// Users
userRouter.get("/users", ...requireStaff, requirePermission(P.USER_READ), asyncHandler(getUsers));
userRouter.get(
  "/users/:id",
  ...requireStaff, requirePermission(P.USER_READ),
  validateRequest(idSchema),
  asyncHandler(getUserById),
);
userRouter.get(
  "/users/:id/activity-logs",
  ...requireStaff, requirePermission(P.ACTIVITY_LOG_READ),
  validateRequest(idSchema),
  asyncHandler(getActivityLogsByUser),
);
userRouter.post(
  "/users",
  ...requireAdmin, requirePermission(P.USER_CREATE),
  uploadSingle("avatar"),
  validateRequest(createUserSchema),
  asyncHandler(createUser),
);
userRouter.patch(
  "/users/:id",
  ...requireAdmin,
  uploadSingle("avatar"), requirePermission(P.USER_UPDATE),
  validateRequest(updateUserSchema),
  asyncHandler(updateUser),
);
userRouter.patch(
  "/users/:id/role",
  ...requireAdmin, requirePermission(P.USER_ROLE_UPDATE),
  validateRequest(updateUserRoleSchema),
  asyncHandler(updateUserRole),
);
userRouter.delete(
  "/users/:id",
  ...requireAdmin, requirePermission(P.USER_DELETE),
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
