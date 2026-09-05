import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import {
  createAffiliate,
  getAffiliateById,
  getAffiliates,
  updateAffiliate,
} from "../controllers/community/affiliate.controller";
import { validateRequest } from "../middleware/validate-request";
import { uploadSingle } from "../middleware/upload";
import {
  createAffiliateSchema,
  createDonationSchema,
  donationListQuerySchema,
  createInKindDonationSchema,
  inKindDonationListQuerySchema,
  updateInKindDonationStatusSchema,
  updateInKindDonationNotesSchema,
  createVolunteerSchema,
  volunteerListQuerySchema,
  approveVolunteerSchema,
  rejectVolunteerSchema,
  activateVolunteerSchema,
  updateVolunteerNotesSchema,
  txRefSchema,
  updateAffiliateSchema,
  updateDonationSchema,
} from "../validations/community";
import { idSchema } from "../validations/common/id.validation";
import {
  createVolunteer,
  getVolunteerById,
  getVolunteers,
  startVolunteerReview,
  approveVolunteer,
  rejectVolunteer,
  activateVolunteer,
  deactivateVolunteer,
  updateVolunteerNotes,
} from "../controllers/community/volunteer.controller";
import {
  createDonation,
  getDonationById,
  getDonations,
  handlePayChanguCallback,
  paychanguWebhook,
  updateDonation,
  verifyDonationPayment,
} from "../controllers/community/donation.controller";
import {
  createInKindDonation,
  getInKindDonationById,
  getInKindDonations,
  updateInKindDonationNotes,
  updateInKindDonationStatus,
} from "../controllers/community/in-kind-donation.controller";

import { requireStaff } from "../middleware/auth.middleware";
import { publicSubmitLimiter } from "../middleware/rate-limit";

const communityRouter = Router();

/**
 * Auth split for this router:
 *   PUBLIC  — giving money/goods, volunteering, viewing affiliates, and the
 *             PayChangu payment return + webhook (the webhook authenticates
 *             itself with an HMAC signature, not a session).
 *   STAFF   — every read of a donor, volunteer or in-kind record, and every
 *             review/approval action. These carry names, emails and phone
 *             numbers and must never have been public.
 */

// Money donations — static/specific routes must come before /:id
communityRouter.get(
  "/donations",
  ...requireStaff,
  validateRequest(donationListQuerySchema),
  asyncHandler(getDonations),
);
communityRouter.get(
  "/donations/verify/:txRef",
  validateRequest(txRefSchema),
  asyncHandler(verifyDonationPayment),
);
communityRouter.all(
  "/donations/paychangu/callback",
  asyncHandler(handlePayChanguCallback),
);
communityRouter.post(
  "/donations/paychangu/webhook",
  asyncHandler(paychanguWebhook),
);

// In-kind (goods & items) donations. Registered before "/donations/:id" —
// Express matches in registration order, so the literal "in-kind" segment has
// to win before ":id" can swallow it and reject it as a malformed ObjectId.
communityRouter.get(
  "/donations/in-kind",
  ...requireStaff,
  validateRequest(inKindDonationListQuerySchema),
  asyncHandler(getInKindDonations),
);
// Public: anyone may offer goods (rate-limited)
communityRouter.post(
  "/donations/in-kind",
  publicSubmitLimiter,
  validateRequest(createInKindDonationSchema),
  asyncHandler(createInKindDonation),
);
communityRouter.get(
  "/donations/in-kind/:id",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(getInKindDonationById),
);
communityRouter.patch(
  "/donations/in-kind/:id/status",
  ...requireStaff,
  validateRequest(updateInKindDonationStatusSchema),
  asyncHandler(updateInKindDonationStatus),
);
communityRouter.patch(
  "/donations/in-kind/:id/notes",
  ...requireStaff,
  validateRequest(updateInKindDonationNotesSchema),
  asyncHandler(updateInKindDonationNotes),
);

communityRouter.get(
  "/donations/:id",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(getDonationById),
);
// Public: anyone may donate
communityRouter.post(
  "/donations",
  validateRequest(createDonationSchema),
  asyncHandler(createDonation),
);
communityRouter.put(
  "/donations/:id",
  ...requireStaff,
  validateRequest(updateDonationSchema),
  asyncHandler(updateDonation),
);

// Affiliates — public to read (they appear on the site), staff to change
communityRouter.get("/affiliates", asyncHandler(getAffiliates));
communityRouter.get(
  "/affiliates/:id",
  validateRequest(idSchema),
  asyncHandler(getAffiliateById),
);
communityRouter.post(
  "/affiliates",
  ...requireStaff,
  uploadSingle("logo"),
  validateRequest(createAffiliateSchema),
  asyncHandler(createAffiliate),
);
communityRouter.put(
  "/affiliates/:id",
  ...requireStaff,
  uploadSingle("logo"),
  validateRequest(updateAffiliateSchema),
  asyncHandler(updateAffiliate),
);

// Volunteers
communityRouter.get(
  "/volunteers",
  ...requireStaff,
  validateRequest(volunteerListQuerySchema),
  asyncHandler(getVolunteers),
);
communityRouter.get(
  "/volunteers/:id",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(getVolunteerById),
);
// Public: anyone may apply to volunteer (rate-limited)
communityRouter.post(
  "/volunteers",
  publicSubmitLimiter,
  validateRequest(createVolunteerSchema),
  asyncHandler(createVolunteer),
);
communityRouter.patch(
  "/volunteers/:id/review",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(startVolunteerReview),
);
communityRouter.patch(
  "/volunteers/:id/approve",
  ...requireStaff,
  validateRequest(approveVolunteerSchema),
  asyncHandler(approveVolunteer),
);
communityRouter.patch(
  "/volunteers/:id/reject",
  ...requireStaff,
  validateRequest(rejectVolunteerSchema),
  asyncHandler(rejectVolunteer),
);
communityRouter.patch(
  "/volunteers/:id/activate",
  ...requireStaff,
  validateRequest(activateVolunteerSchema),
  asyncHandler(activateVolunteer),
);
communityRouter.patch(
  "/volunteers/:id/deactivate",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(deactivateVolunteer),
);
communityRouter.patch(
  "/volunteers/:id/notes",
  ...requireStaff,
  validateRequest(updateVolunteerNotesSchema),
  asyncHandler(updateVolunteerNotes),
);

export default communityRouter;
