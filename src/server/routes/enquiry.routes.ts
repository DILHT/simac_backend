import { Router } from "express";
import { validateRequest } from "@/server/middleware/validate-request";
import { requireStaff } from "@/server/middleware/auth.middleware";
import { publicSubmitLimiter } from "@/server/middleware/rate-limit";
import {
  createEnquirySchema,
  updateEnquirySchema,
  enquiryIdSchema,
  listEnquiriesQuerySchema,
} from "@/server/validations/enquiry";
import {
  createEnquiry,
  listEnquiries,
  getEnquiryById,
  updateEnquiry,
  deleteEnquiry,
  enquiryStats,
} from "@/server/controllers/enquiry/enquiry.controller";

const enquiryRouter = Router();
// Shared guard — see @/types/roles for who these cover.
const adminGuard = requireStaff;

// Public submit (rate-limited)
enquiryRouter.post(
  "/",
  publicSubmitLimiter,
  validateRequest(createEnquirySchema),
  createEnquiry,
);

// Admin — stats route before /:id so "stats" isn't treated as an id
enquiryRouter.get("/stats", ...adminGuard, enquiryStats);
enquiryRouter.get("/", ...adminGuard, validateRequest(listEnquiriesQuerySchema), listEnquiries);
enquiryRouter.get("/:id", ...adminGuard, validateRequest(enquiryIdSchema), getEnquiryById);
enquiryRouter.patch("/:id", ...adminGuard, validateRequest(updateEnquirySchema), updateEnquiry);
enquiryRouter.delete("/:id", ...adminGuard, validateRequest(enquiryIdSchema), deleteEnquiry);

export default enquiryRouter;