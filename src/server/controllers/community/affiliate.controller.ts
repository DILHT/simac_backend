import type { Request, Response } from "express";
import { AffiliateModel } from "@/server/models/community";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "@/server/controllers/user/activity-log.controller";
import type {
  CreateAffiliateDTO,
  UpdateAffiliateDTO,
} from "@/server/validations/community";

export const createAffiliate = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateAffiliateDTO;

    const affiliate = await AffiliateModel.create(body);

    await logActivity({
      action: "CREATE_AFFILIATE",
      resource: "Affiliate",
      resourceId: affiliate._id.toString(),
      description: `Affiliate ${affiliate.name} created`,
      metadata: {
        type: affiliate.type,
        status: affiliate.status,
        website: affiliate.website,
        email: affiliate.email,
      },
      req,
    });

    sendResponse(res, {
      statusCode: 201,
      message: "Affiliate created successfully",
      data: affiliate,
    });
  },
);

export const getAffiliates = asyncHandler(
  async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);

    const [affiliates, total] = await Promise.all([
      AffiliateModel.find({ status: { $ne: "archived" } })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      AffiliateModel.countDocuments({ status: { $ne: "archived" } }),
    ]);

    sendResponse(res, {
      statusCode: 200,
      message: "Affiliates fetched successfully",
      data: affiliates,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getAffiliateById = asyncHandler(
  async (req: Request, res: Response) => {
    const affiliate = await AffiliateModel.findById(req.params.id);

    if (!affiliate) {
      throw new ApiError(404, "Affiliate not found");
    }

    sendResponse(res, {
      statusCode: 200,
      message: "Affiliate fetched successfully",
      data: affiliate,
    });
  },
);

export const updateAffiliate = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as UpdateAffiliateDTO;

    const affiliate = await AffiliateModel.findByIdAndUpdate(
      req.params.id,
      body,
      { new: true, runValidators: true },
    );

    if (!affiliate) {
      throw new ApiError(404, "Affiliate not found");
    }

    await logActivity({
      action: "UPDATE_AFFILIATE",
      resource: "Affiliate",
      resourceId: affiliate._id.toString(),
      description: `Affiliate ${affiliate.name} updated`,
      metadata: body,
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Affiliate updated successfully",
      data: affiliate,
    });
  },
);
