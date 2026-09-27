import { Router } from "express";
import { validateRequest } from "@/server/middleware/validate-request";
import {
  requireStaff,
  requirePermission,
} from "@/server/middleware/auth.middleware";
import { PERMISSIONS as P } from "@/types/permissions";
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
  requirePermission(P.EVENT_READ),
  validateRequest(listEventsQuerySchema),
  listAdminEvents,
);
eventRouter.get(
  "/admin/:id",
  ...requireStaff,
  requirePermission(P.EVENT_READ),
  validateRequest(eventIdSchema),
  getAdminEventById,
);
eventRouter.post(
  "/",
  ...requireStaff,
  requirePermission(P.EVENT_CREATE),
  validateRequest(createEventSchema),
  createEvent,
);
eventRouter.patch(
  "/:id",
  ...requireStaff,
  requirePermission(P.EVENT_UPDATE),
  validateRequest(updateEventSchema),
  updateEvent,
);
eventRouter.delete(
  "/:id",
  ...requireStaff,
  requirePermission(P.EVENT_DELETE),
  validateRequest(eventIdSchema),
  deleteEvent,
);
eventRouter.post(
  "/:id/publish",
  ...requireStaff,
  requirePermission(P.EVENT_PUBLISH),
  validateRequest(eventIdSchema),
  publishEvent,
);
eventRouter.post(
  "/:id/unpublish",
  ...requireStaff,
  requirePermission(P.EVENT_PUBLISH),
  validateRequest(eventIdSchema),
  unpublishEvent,
);
// multer runs BEFORE validateRequest: it parses multipart/form-data and
// populates req.body/req.file, which validation would otherwise find empty.
// The permission check runs before multer so an unauthorized upload is
// rejected without buffering the file.
eventRouter.post(
  "/:id/cover",
  ...requireStaff,
  requirePermission(P.EVENT_UPDATE),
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
