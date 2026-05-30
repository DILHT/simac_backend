import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import {
  getOverviewStats,
  getStoreAnalytics,
  getDonationsAnalytics,
  getApplicationsAnalytics,
  getCommunityAnalytics,
  getRecentActivity,
} from "../controllers/analytics.controller";

const analyticsRouter = Router();

analyticsRouter.get("/overview", asyncHandler(getOverviewStats));
analyticsRouter.get("/store", asyncHandler(getStoreAnalytics));
analyticsRouter.get("/donations", asyncHandler(getDonationsAnalytics));
analyticsRouter.get("/applications", asyncHandler(getApplicationsAnalytics));
analyticsRouter.get("/community", asyncHandler(getCommunityAnalytics));
analyticsRouter.get("/recent-activity", asyncHandler(getRecentActivity));

export default analyticsRouter;
