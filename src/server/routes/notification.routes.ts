import { Router } from "express";
import { requireStaff } from "@/server/middleware/auth.middleware";
import {
  listNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
} from "@/server/controllers/notification/notification.controller";

const notificationRouter = Router();

// Staff only, with no extra permission: each row carries its own `permission`
// and the controller filters the list to what this caller may act on. Gating
// the whole route would hide, say, enquiry alerts from someone who can read
// enquiries but holds nothing else.
notificationRouter.use(...requireStaff);

// "read-all" before "/:id/read" so the literal is never read as an id.
notificationRouter.patch("/read-all", markAllNotificationsRead);
notificationRouter.get("/unread-count", getUnreadCount);
notificationRouter.get("/", listNotifications);
notificationRouter.patch("/:id/read", markNotificationRead);

export default notificationRouter;
