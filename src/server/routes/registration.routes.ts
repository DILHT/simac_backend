import { Router } from "express";
import { validateRequest } from "@/server/middleware/validate-request";
import {
  requireStaff,
  requirePermission,
} from "@/server/middleware/auth.middleware";
import { PERMISSIONS as P } from "@/types/permissions";
import { eventRegistrationLimiter } from "@/server/middleware/rate-limit";
import {
  createRegistrationSchema,
  updateRegistrationSchema,
  registrationIdSchema,
  eventIdParamSchema,
  listRegistrationsQuerySchema,
} from "@/server/validations/registration";
import {
  createRegistration,
  listRegistrations,
  listRegistrationsForEvent,
  getRegistrationById,
  updateRegistration,
  deleteRegistration,
} from "@/server/controllers/registration/registration.controller";

const registrationRouter = Router();

// ─── Public ──────────────────────────────────────────────────────
// Its own limiter instance, NOT publicSubmitLimiter (separate IP budget).
registrationRouter.post(
  "/",
  eventRegistrationLimiter,
  validateRequest(createRegistrationSchema),
  createRegistration,
);

// ─── Admin ───────────────────────────────────────────────────────
// Literal "event" segment registered before /:id so it is never read as an id.
registrationRouter.get(
  "/event/:eventId",
  ...requireStaff,
  requirePermission(P.REGISTRATION_READ),
  validateRequest(eventIdParamSchema),
  listRegistrationsForEvent,
);
registrationRouter.get(
  "/",
  ...requireStaff,
  requirePermission(P.REGISTRATION_READ),
  validateRequest(listRegistrationsQuerySchema),
  listRegistrations,
);
registrationRouter.get(
  "/:id",
  ...requireStaff,
  requirePermission(P.REGISTRATION_READ),
  validateRequest(registrationIdSchema),
  getRegistrationById,
);
registrationRouter.patch(
  "/:id",
  ...requireStaff,
  requirePermission(P.REGISTRATION_UPDATE),
  validateRequest(updateRegistrationSchema),
  updateRegistration,
);
registrationRouter.delete(
  "/:id",
  ...requireStaff,
  requirePermission(P.REGISTRATION_DELETE),
  validateRequest(registrationIdSchema),
  deleteRegistration,
);

export default registrationRouter;
