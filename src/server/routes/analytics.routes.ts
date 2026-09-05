import { Router } from "express";
import rateLimit from "express-rate-limit";
import { asyncHandler } from "../utils/asyncHandler";
import {
  getOverviewStats,
  getStoreAnalytics,
  getDonationsAnalytics,
  getApplicationsAnalytics,
  getCommunityAnalytics,
  getRecentActivity,
} from "../controllers/analytics.controller";
import { requireStaff, requirePermission } from "../middleware/auth.middleware";
import { PERMISSIONS as P } from "@/types/permissions";

const analyticsRouter = Router();

const analyticsRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many analytics requests, please try again later" },
});

analyticsRouter.use(analyticsRateLimit);

analyticsRouter.use(...requireStaff, requirePermission(P.ANALYTICS_READ));

analyticsRouter.get("/overview", asyncHandler(getOverviewStats));
analyticsRouter.get("/store", asyncHandler(getStoreAnalytics));
analyticsRouter.get("/donations", asyncHandler(getDonationsAnalytics));
analyticsRouter.get("/applications", asyncHandler(getApplicationsAnalytics));
analyticsRouter.get("/community", asyncHandler(getCommunityAnalytics));
analyticsRouter.get("/recent-activity", asyncHandler(getRecentActivity));

export default analyticsRouter;
