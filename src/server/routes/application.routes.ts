import { Router } from "express";

import { asyncHandler } from "@/server/utils/asyncHandler";
import { validateRequest } from "@/server/middleware/validate-request";
import { idSchema } from "@/server/validations/common/id.validation";
import {
  applicationListQuerySchema,
  approveApplicationSchema,
  createArtsCultureApplicationSchema,
  createMusicApplicationSchema,
  reviewApplicationSchema,
  updateApplicationStatusSchema,
} from "@/server/validations/application";

import {
  approveApplication,
  createArtsCultureApplication,
  createMusicApplication,
  getApplicationById,
  getApplications,
  getArtsCultureApplications,
  getMusicApplications,
  holdApplication,
  rejectApplication,
  updateApplicationStatus,
} from "@/server/controllers/application/application.controller";
import { requireStaff, requirePermission } from "@/server/middleware/auth.middleware";
import { PERMISSIONS as P } from "@/types/permissions";
import { publicSubmitLimiter } from "@/server/middleware/rate-limit";

const applicationsRouter = Router();

applicationsRouter.post(
  "/music",
  publicSubmitLimiter,
  validateRequest(createMusicApplicationSchema),
  asyncHandler(createMusicApplication),
);
applicationsRouter.post(
  "/arts-culture",
  publicSubmitLimiter,
  validateRequest(createArtsCultureApplicationSchema),
  asyncHandler(createArtsCultureApplication),
);

applicationsRouter.get(
  "/",
  ...requireStaff,
  requirePermission(P.APPLICATION_READ),
  validateRequest(applicationListQuerySchema),
  asyncHandler(getApplications),
);
applicationsRouter.get(
  "/music",
  ...requireStaff,
  requirePermission(P.APPLICATION_READ),
  validateRequest(applicationListQuerySchema),
  asyncHandler(getMusicApplications),
);
applicationsRouter.get(
  "/arts-culture",
  ...requireStaff,
  requirePermission(P.APPLICATION_READ),
  validateRequest(applicationListQuerySchema),
  asyncHandler(getArtsCultureApplications),
);

applicationsRouter.get(
  "/:id",
  ...requireStaff,
  requirePermission(P.APPLICATION_READ),
  validateRequest(idSchema),
  asyncHandler(getApplicationById),
);
applicationsRouter.patch(
  "/:id/status",
  ...requireStaff,
  requirePermission(P.APPLICATION_REVIEW),
  validateRequest(updateApplicationStatusSchema),
  asyncHandler(updateApplicationStatus),
);
applicationsRouter.post(
  "/:id/approve",
  ...requireStaff,
  requirePermission(P.APPLICATION_REVIEW),
  validateRequest(approveApplicationSchema),
  asyncHandler(approveApplication),
);
applicationsRouter.post(
  "/:id/reject",
  ...requireStaff,
  requirePermission(P.APPLICATION_REVIEW),
  validateRequest(reviewApplicationSchema),
  asyncHandler(rejectApplication),
);
applicationsRouter.post(
  "/:id/on-hold",
  ...requireStaff,
  requirePermission(P.APPLICATION_REVIEW),
  validateRequest(reviewApplicationSchema),
  asyncHandler(holdApplication),
);

export default applicationsRouter;
