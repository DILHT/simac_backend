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
import { requireStaff } from "@/server/middleware/auth.middleware";
import { publicSubmitLimiter } from "@/server/middleware/rate-limit";

const applicationsRouter = Router();

// ─── Public: anyone may submit an application (rate-limited) ──────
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

// ─── Staff: everything below reads or decides on applicant PII ────
applicationsRouter.get(
  "/",
  ...requireStaff,
  validateRequest(applicationListQuerySchema),
  asyncHandler(getApplications),
);
applicationsRouter.get(
  "/music",
  ...requireStaff,
  validateRequest(applicationListQuerySchema),
  asyncHandler(getMusicApplications),
);
applicationsRouter.get(
  "/arts-culture",
  ...requireStaff,
  validateRequest(applicationListQuerySchema),
  asyncHandler(getArtsCultureApplications),
);

applicationsRouter.get(
  "/:id",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(getApplicationById),
);
applicationsRouter.patch(
  "/:id/status",
  ...requireStaff,
  validateRequest(updateApplicationStatusSchema),
  asyncHandler(updateApplicationStatus),
);
applicationsRouter.post(
  "/:id/approve",
  ...requireStaff,
  validateRequest(approveApplicationSchema),
  asyncHandler(approveApplication),
);
applicationsRouter.post(
  "/:id/reject",
  ...requireStaff,
  validateRequest(reviewApplicationSchema),
  asyncHandler(rejectApplication),
);
applicationsRouter.post(
  "/:id/on-hold",
  ...requireStaff,
  validateRequest(reviewApplicationSchema),
  asyncHandler(holdApplication),
);

export default applicationsRouter;
