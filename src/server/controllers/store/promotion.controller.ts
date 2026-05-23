import type { Request, Response } from "express";
import { getActorId } from "@/server/utils/request.utils";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { PromotionModel } from "@/server/models/store/promotion.model";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "../user/activity-log.controller";
import type {
  CreatePromotionDTO,
  SetPromotionStatusDTO,
  UpdatePromotionDTO,
} from "@/server/validations/store";

export const createPromotion = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreatePromotionDTO;
    const promotion = await PromotionModel.create({ ...body, createdBy: getActorId(req) });

    await logActivity({
      action: "CREATE_PROMOTION",
      resource: "Promotion",
      resourceId: promotion._id.toString(),
      description: `Promotion ${promotion.code} created`,
      metadata: {
        title: promotion.title,
        type: promotion.type,
      },
    });

    sendResponse(res, {
      statusCode: 201,
      message: "Promotion created successfully",
      data: promotion,
    });
  },
);

export const getPromotions = asyncHandler(
  async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);

    const [promotions, total] = await Promise.all([
      PromotionModel.find()
        .populate("products")
        .populate("categories")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      PromotionModel.countDocuments(),
    ]);

    sendResponse(res, {
      statusCode: 200,
      message: "Promotions fetched successfully",
      data: promotions,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getPromotionById = asyncHandler(
  async (req: Request, res: Response) => {
    const promotion = await PromotionModel.findById(req.params.id)
      .populate("products")
      .populate("categories");

    if (!promotion) {
      throw new ApiError(404, "Promotion not found");
    }

    sendResponse(res, {
      statusCode: 200,
      message: "Promotion fetched successfully",
      data: promotion,
    });
  },
);

export const updatePromotion = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as UpdatePromotionDTO;

    const promotion = await PromotionModel.findByIdAndUpdate(
      req.params.id,
      body,
      {
        new: true,
      },
    );

    if (!promotion) {
      throw new ApiError(404, "Promotion not found");
    }

    await logActivity({
      action: "UPDATE_PROMOTION",
      resource: "Promotion",
      resourceId: promotion._id.toString(),
      description: `Promotion ${promotion.code} updated`,
      metadata: body,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Promotion updated successfully",
      data: promotion,
    });
  },
);

export const setPromotionStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const { isActive } = req.body as SetPromotionStatusDTO;

    if (typeof isActive !== "boolean") {
      throw new ApiError(400, "isActive must be a boolean");
    }

    const promotion = await PromotionModel.findById(req.params.id);

    if (!promotion) {
      throw new ApiError(404, "Promotion not found");
    }

    if (isActive) {
      const now = new Date();

      if (promotion.startDate > now) {
        throw new ApiError(
          400,
          "Promotion cannot be activated before its start date",
        );
      }

      if (promotion.endDate < now) {
        throw new ApiError(
          400,
          "Promotion cannot be activated because it has already expired",
        );
      }
    }

    promotion.isActive = isActive;
    await promotion.save();

    await logActivity({
      action: isActive ? "ACTIVATE_PROMOTION" : "DEACTIVATE_PROMOTION",
      resource: "Promotion",
      resourceId: promotion._id.toString(),
      description: `Promotion ${promotion.code} ${
        isActive ? "activated" : "deactivated"
      }`,
      metadata: {
        code: promotion.code,
        isActive,
      },
    });

    sendResponse(res, {
      statusCode: 200,
      message: `Promotion ${isActive ? "activated" : "deactivated"} successfully`,
      data: promotion,
    });
  },
);

export const deletePromotion = asyncHandler(
  async (req: Request, res: Response) => {
    const promotion = await PromotionModel.findByIdAndDelete(req.params.id);

    if (!promotion) {
      throw new ApiError(404, "Promotion not found");
    }

    await logActivity({
      action: "DELETE_PROMOTION",
      resource: "Promotion",
      resourceId: promotion._id.toString(),
      description: `Promotion ${promotion.code} deleted`,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Promotion deleted successfully",
    });
  },
);
