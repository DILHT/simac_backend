import { Router } from "express";

import {
  activityLogQuerySchema,
  createActivityLogSchema,
  createUserSchema,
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
} from "../controllers/user/user.controller";
import { validateRequest } from "../middleware/validate-request";
import { asyncHandler } from "../utils/asyncHandler";
import { idSchema } from "../validations/common/id.validation";

const userRouter = Router();

// Activity logs
userRouter.get(
  "/activity-logs",
  validateRequest(activityLogQuerySchema),
  asyncHandler(getActivityLogs),
);
userRouter.get(
  "/activity-logs/:id",
  validateRequest(idSchema),
  asyncHandler(getActivityLogById),
);
userRouter.post(
  "/activity-logs",
  validateRequest(createActivityLogSchema),
  asyncHandler(createActivityLog),
);

// Users
userRouter.get("/users", asyncHandler(getUsers));
userRouter.get(
  "/users/:id",
  validateRequest(idSchema),
  asyncHandler(getUserById),
);
userRouter.get(
  "/users/:id/activity-logs",
  validateRequest(idSchema),
  asyncHandler(getActivityLogsByUser),
);
userRouter.post(
  "/users",
  validateRequest(createUserSchema),
  asyncHandler(createUser),
);
userRouter.patch(
  "/users/:id",
  validateRequest(updateUserSchema),
  asyncHandler(updateUser),
);
userRouter.delete(
  "/users/:id",
  validateRequest(idSchema),
  asyncHandler(deleteUser),
);

export default userRouter;
