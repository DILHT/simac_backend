import type { Request, Response } from "express";
import { AffiliateModel } from "@/server/models/community";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { applySearch } from "@/server/utils/searchFilter";
import { logActivity } from "@/server/controllers/user/activity-log.controller";
import { uploadToCloudinary } from "@/server/utils/cloudinary";
import type {
  CreateAffiliateDTO,
  UpdateAffiliateDTO,
} from "@/server/validations/community";

export const createAffiliate = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateAffiliateDTO;

    let logo = body.logo ?? null;

    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer, {
        folder: "simac/affiliates",
        resource_type: "image",
        transformation: [{ width: 400, height: 400, crop: "limit" }],
      });
      logo = result.secure_url;
    }

    const affiliate = await AffiliateModel.create({ ...body, logo });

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
    const { search, status } = req.query as {
      search?: string;
      status?: string;
    };

    // Archived affiliates stay hidden unless asked for by name.
    const filter: Record<string, unknown> = status
      ? { status }
      : { status: { $ne: "archived" } };
    applySearch(filter, search, [
      "name",
      "type",
      "email",
      "website",
      "tags",
    ]);

    const [affiliates, total] = await Promise.all([
      AffiliateModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      AffiliateModel.countDocuments(filter),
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

    let updateData: UpdateAffiliateDTO = body;

    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer, {
        folder: "simac/affiliates",
        public_id: `affiliate_${req.params.id}`,
        overwrite: true,
        invalidate: true,
        resource_type: "image",
        transformation: [{ width: 400, height: 400, crop: "limit" }],
      });
      updateData = { ...body, logo: result.secure_url };
    }

    const affiliate = await AffiliateModel.findByIdAndUpdate(
      req.params.id,
      updateData,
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
