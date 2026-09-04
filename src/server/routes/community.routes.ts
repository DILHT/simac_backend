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

const communityRouter = Router();

// Money donations — static/specific routes must come before /:id
communityRouter.get(
  "/donations",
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
  validateRequest(inKindDonationListQuerySchema),
  asyncHandler(getInKindDonations),
);
communityRouter.post(
  "/donations/in-kind",
  validateRequest(createInKindDonationSchema),
  asyncHandler(createInKindDonation),
);
communityRouter.get(
  "/donations/in-kind/:id",
  validateRequest(idSchema),
  asyncHandler(getInKindDonationById),
);
communityRouter.patch(
  "/donations/in-kind/:id/status",
  validateRequest(updateInKindDonationStatusSchema),
  asyncHandler(updateInKindDonationStatus),
);
communityRouter.patch(
  "/donations/in-kind/:id/notes",
  validateRequest(updateInKindDonationNotesSchema),
  asyncHandler(updateInKindDonationNotes),
);

communityRouter.get(
  "/donations/:id",
  validateRequest(idSchema),
  asyncHandler(getDonationById),
);
communityRouter.post(
  "/donations",
  validateRequest(createDonationSchema),
  asyncHandler(createDonation),
);
communityRouter.put(
  "/donations/:id",
  validateRequest(updateDonationSchema),
  asyncHandler(updateDonation),
);

// Affiliates
communityRouter.get("/affiliates", asyncHandler(getAffiliates));
communityRouter.get(
  "/affiliates/:id",
  validateRequest(idSchema),
  asyncHandler(getAffiliateById),
);
communityRouter.post(
  "/affiliates",
  uploadSingle("logo"),
  validateRequest(createAffiliateSchema),
  asyncHandler(createAffiliate),
);
communityRouter.put(
  "/affiliates/:id",
  uploadSingle("logo"),
  validateRequest(updateAffiliateSchema),
  asyncHandler(updateAffiliate),
);

// Volunteers
communityRouter.get(
  "/volunteers",
  validateRequest(volunteerListQuerySchema),
  asyncHandler(getVolunteers),
);
communityRouter.get(
  "/volunteers/:id",
  validateRequest(idSchema),
  asyncHandler(getVolunteerById),
);
communityRouter.post(
  "/volunteers",
  validateRequest(createVolunteerSchema),
  asyncHandler(createVolunteer),
);
communityRouter.patch(
  "/volunteers/:id/review",
  validateRequest(idSchema),
  asyncHandler(startVolunteerReview),
);
communityRouter.patch(
  "/volunteers/:id/approve",
  validateRequest(approveVolunteerSchema),
  asyncHandler(approveVolunteer),
);
communityRouter.patch(
  "/volunteers/:id/reject",
  validateRequest(rejectVolunteerSchema),
  asyncHandler(rejectVolunteer),
);
communityRouter.patch(
  "/volunteers/:id/activate",
  validateRequest(activateVolunteerSchema),
  asyncHandler(activateVolunteer),
);
communityRouter.patch(
  "/volunteers/:id/deactivate",
  validateRequest(idSchema),
  asyncHandler(deactivateVolunteer),
);
communityRouter.patch(
  "/volunteers/:id/notes",
  validateRequest(updateVolunteerNotesSchema),
  asyncHandler(updateVolunteerNotes),
);

export default communityRouter;
