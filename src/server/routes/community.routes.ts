import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import {
  createAffiliate,
  getAffiliateById,
  getAffiliates,
  updateAffiliate,
} from "../controllers/community/affiliate.controller";
import { validateRequest } from "../middleware/validate-request";
import {
  createAffiliateSchema,
  createDonationSchema,
  createVolunteerSchema,
  txRefSchema,
  updateAffiliateSchema,
  updateDonationSchema,
  updateVolunteerSchema,
} from "../validations/community";
import { idSchema } from "../validations/common/id.validation";
import {
  createVolunteer,
  getVolunteerById,
  getVolunteers,
  updateVolunteer,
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

// Donations
communityRouter.get("/donations", asyncHandler(getDonations));
communityRouter.get(
  "/donations/verify/:txRef",
  validateRequest(txRefSchema),
  asyncHandler(verifyDonationPayment),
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
communityRouter.all(
  "/donations/paychangu/callback",
  asyncHandler(handlePayChanguCallback),
);
communityRouter.post(
  "/donations/paychangu/webhook",
  asyncHandler(paychanguWebhook),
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
  validateRequest(createAffiliateSchema),
  asyncHandler(createAffiliate),
);
communityRouter.put(
  "/affiliates/:id",
  validateRequest(updateAffiliateSchema),
  asyncHandler(updateAffiliate),
);

// Volunteers
communityRouter.get("/volunteers", asyncHandler(getVolunteers));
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
communityRouter.put(
  "/volunteers/:id",
  validateRequest(updateVolunteerSchema),
  asyncHandler(updateVolunteer),
);

export default communityRouter;
