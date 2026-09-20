import { Router } from "express";
import { validateRequest } from "@/server/middleware/validate-request";
import { requireStaff } from "@/server/middleware/auth.middleware";
import { imageUpload } from "@/server/middleware/upload";
import {
  createEventSchema,
  updateEventSchema,
  eventIdSchema,
  eventSlugSchema,
  listEventsQuerySchema,
} from "@/server/validations/event";
import {
  listPublicEvents,
  getFeaturedEvent,
  getPublicEventBySlug,
  listAdminEvents,
  getAdminEventById,
  createEvent,
  updateEvent,
  deleteEvent,
  publishEvent,
  unpublishEvent,
  uploadEventCover,
} from "@/server/controllers/event/event.controller";

const eventRouter = Router();

// ─── Admin ───────────────────────────────────────────────────────
// Literal segments are registered before any ":param" route so that
// "admin" and "featured" are never swallowed by /:slug.
eventRouter.get(
  "/admin",
  ...requireStaff,
  validateRequest(listEventsQuerySchema),
  listAdminEvents,
);
eventRouter.get(
  "/admin/:id",
  ...requireStaff,
  validateRequest(eventIdSchema),
  getAdminEventById,
);
eventRouter.post(
  "/",
  ...requireStaff,
  validateRequest(createEventSchema),
  createEvent,
);
eventRouter.patch(
  "/:id",
  ...requireStaff,
  validateRequest(updateEventSchema),
  updateEvent,
);
eventRouter.delete(
  "/:id",
  ...requireStaff,
  validateRequest(eventIdSchema),
  deleteEvent,
);
eventRouter.post(
  "/:id/publish",
  ...requireStaff,
  validateRequest(eventIdSchema),
  publishEvent,
);
eventRouter.post(
  "/:id/unpublish",
  ...requireStaff,
  validateRequest(eventIdSchema),
  unpublishEvent,
);
// multer runs BEFORE validateRequest: it parses multipart/form-data and
// populates req.body/req.file, which validation would otherwise find empty.
eventRouter.post(
  "/:id/cover",
  ...requireStaff,
  imageUpload.single("image"),
  validateRequest(eventIdSchema),
  uploadEventCover,
);

// ─── Public ──────────────────────────────────────────────────────
eventRouter.get("/featured", getFeaturedEvent);
eventRouter.get("/", validateRequest(listEventsQuerySchema), listPublicEvents);
eventRouter.get(
  "/:slug",
  validateRequest(eventSlugSchema),
  getPublicEventBySlug,
);

export default eventRouter;
