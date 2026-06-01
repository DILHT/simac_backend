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

const communityRouter = Router();

// Donations — static/specific routes must come before /:id
communityRouter.get("/donations", asyncHandler(getDonations));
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
