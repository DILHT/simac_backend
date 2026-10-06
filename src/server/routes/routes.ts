import { Router } from "express";
import { sendResponse } from "../utils/ApiResponse";
import { env } from "@/config/env";
import mongoose from "mongoose";
import userRouter from "./user.routes";
import storeRouter from "./store.routes";
import communityRouter from "./community.routes";
import applicationsRouter from "./application.routes";
import analyticsRouter from "./analytics.routes";
import authRouter from "./auth.routes";
import blogRouter from "./blog.routes";
import newsRouter from "./news.routes";
import eventRouter from "./event.routes";
import registrationRouter from "./registration.routes";
import galleryRouter from "./gallery.routes";
import enquiryRouter from "./enquiry.routes";
import notificationRouter from "./notification.routes";
import settingsRouter from "./settings.routes";

const router: Router = Router();

//Health check
router.get("/health", (_req, res) => {
  sendResponse(res, {
    statusCode: 200,
    message: "Simac Backend Server is healthy",
    data: {
      uptime: process.uptime(),
      environment: env.NODE_ENV,
      database:
        mongoose.connection.readyState === 1 ? "connected" : "disconnected",
      timestamp: new Date().toISOString(),
    },
  });
});

router.use("/auth", authRouter);
router.use("/user-management", userRouter);
router.use("/store", storeRouter);
router.use("/community", communityRouter);
router.use("/applications", applicationsRouter);
router.use("/analytics", analyticsRouter);

router.use("/blogs", blogRouter);
router.use("/news", newsRouter);
router.use("/events", eventRouter);
router.use("/registrations", registrationRouter);
router.use("/gallery", galleryRouter);
router.use("/enquiries", enquiryRouter);
router.use("/notifications", notificationRouter);
router.use("/settings", settingsRouter);

export default router;
