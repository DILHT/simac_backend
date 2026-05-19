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

const applicationsRouter = Router();

// List
applicationsRouter.get(
  "/",
  validateRequest(applicationListQuerySchema),
  asyncHandler(getApplications),
);
applicationsRouter.get(
  "/music",
  validateRequest(applicationListQuerySchema),
  asyncHandler(getMusicApplications),
);
applicationsRouter.get(
  "/arts-culture",
  validateRequest(applicationListQuerySchema),
  asyncHandler(getArtsCultureApplications),
);

// Create
applicationsRouter.post(
  "/music",
  validateRequest(createMusicApplicationSchema),
  asyncHandler(createMusicApplication),
);
applicationsRouter.post(
  "/arts-culture",
  validateRequest(createArtsCultureApplicationSchema),
  asyncHandler(createArtsCultureApplication),
);

// Review / detail
applicationsRouter.get(
  "/:id",
  validateRequest(idSchema),
  asyncHandler(getApplicationById),
);
applicationsRouter.patch(
  "/:id/status",
  validateRequest(updateApplicationStatusSchema),
  asyncHandler(updateApplicationStatus),
);
applicationsRouter.post(
  "/:id/approve",
  validateRequest(approveApplicationSchema),
  asyncHandler(approveApplication),
);
applicationsRouter.post(
  "/:id/reject",
  validateRequest(reviewApplicationSchema),
  asyncHandler(rejectApplication),
);
applicationsRouter.post(
  "/:id/on-hold",
  validateRequest(reviewApplicationSchema),
  asyncHandler(holdApplication),
);

export default applicationsRouter;
