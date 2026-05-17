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
  updateAffiliateSchema,
} from "../validations/community";
import { idSchema } from "../validations/common/id.validation";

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

export default communityRouter;
