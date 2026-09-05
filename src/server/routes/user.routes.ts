import { Router } from "express";

import {
  activityLogQuerySchema,
  createActivityLogSchema,
  createUserSchema,
  updateUserSchema,
  updateUserRoleSchema,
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
import { getPermissionMatrix } from "../controllers/user/permission-matrix.controller";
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

const userRouter = Router();

// Read-only: the role/permission mapping the middleware enforces.
// Any panel user may read it — it describes the authorization model rather than
// exposing data, and staff need it to understand their own capabilities.
userRouter.get(
  "/permissions-matrix",
  ...requireStaff,
  asyncHandler(getPermissionMatrix),
);

// Activity logs — reading the audit trail is staff; writing entries is admin.
userRouter.get(
  "/activity-logs",
  ...requireStaff,
  requirePermission(P.ACTIVITY_LOG_READ),
  validateRequest(activityLogQuerySchema),
  asyncHandler(getActivityLogs),
);
userRouter.get(
  "/activity-logs/:id",
  ...requireStaff,
  requirePermission(P.ACTIVITY_LOG_READ),
  validateRequest(idSchema),
  asyncHandler(getActivityLogById),
);
userRouter.post(
  "/activity-logs",
  ...requireAdmin,
  requirePermission(P.ACTIVITY_LOG_CREATE),
  validateRequest(createActivityLogSchema),
  asyncHandler(createActivityLog),
);

// Users
userRouter.get(
  "/users",
  ...requireStaff,
  requirePermission(P.USER_READ),
  asyncHandler(getUsers),
);
userRouter.get(
  "/users/:id",
  ...requireStaff,
  requirePermission(P.USER_READ),
  validateRequest(idSchema),
  asyncHandler(getUserById),
);
userRouter.get(
  "/users/:id/activity-logs",
  ...requireStaff,
  requirePermission(P.ACTIVITY_LOG_READ),
  validateRequest(idSchema),
  asyncHandler(getActivityLogsByUser),
);
userRouter.post(
  "/users",
  ...requireAdmin,
  requirePermission(P.USER_CREATE),
  uploadSingle("avatar"),
  validateRequest(createUserSchema),
  asyncHandler(createUser),
);
userRouter.patch(
  "/users/:id",
  ...requireAdmin,
  requirePermission(P.USER_UPDATE),
  uploadSingle("avatar"),
  validateRequest(updateUserSchema),
  asyncHandler(updateUser),
);
userRouter.patch(
  "/users/:id/role",
  ...requireAdmin,
  requirePermission(P.USER_ROLE_UPDATE),
  validateRequest(updateUserRoleSchema),
  asyncHandler(updateUserRole),
);
userRouter.delete(
  "/users/:id",
  ...requireAdmin,
  requirePermission(P.USER_DELETE),
  validateRequest(idSchema),
  asyncHandler(deleteUser),
);

export default userRouter;
