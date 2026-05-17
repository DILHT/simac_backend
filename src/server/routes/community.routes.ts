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
  createVolunteerSchema,
  updateAffiliateSchema,
  updateVolunteerSchema,
} from "../validations/community";
import { idSchema } from "../validations/common/id.validation";
import {
  createVolunteer,
  getVolunteerById,
  getVolunteers,
  updateVolunteer,
} from "../controllers/community/volunteer.controller";

const communityRouter = Router();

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
