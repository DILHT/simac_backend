import type { QueryFilter } from "mongoose";
import type { Request, Response } from "express";
import { getRequiredActorId } from "@/server/utils/request.utils";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import type { Product } from "@/server/models/store";
import { ProductModel, PromotionModel } from "@/server/models/store";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "../user/activity-log.controller";
import {
  calculateDiscount,
  getActivePromotionByCode,
} from "@/server/utils/store.utils";
import type {
  CreatePromotionDTO,
  SetPromotionStatusDTO,
  UpdatePromotionDTO,
  ValidatePromotionDTO,
} from "@/server/validations/store";
import { sanitizeMetadata } from "@/server/utils/string.utils";

export const createPromotion = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreatePromotionDTO;
    const promotion = await PromotionModel.create({
      ...body,
      createdBy: getRequiredActorId(req),
    });

    await logActivity({
      action: "CREATE_PROMOTION",
      resource: "Promotion",
      resourceId: promotion._id.toString(),
      description: `Promotion ${promotion.code} created`,
      metadata: {
        title: promotion.title,
        type: promotion.type,
      },
      req,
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
    const { isActive } = req.query;

    const filter: Record<string, unknown> = {};
    if (isActive === "true") {
      const now = new Date();
      filter.isActive = true;
      filter.endDate = { $gte: now };
    } else if (isActive === "false") {
      filter.isActive = false;
    }

    const [promotions, total] = await Promise.all([
      PromotionModel.find(filter)
        .populate("products")
        .populate("categories")
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit),
      PromotionModel.countDocuments(filter),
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

    const existing = await PromotionModel.findById(req.params.id);
    if (!existing) {
      throw new ApiError(404, "Promotion not found");
    }

    const criticalFields = ["value", "type", "startDate", "endDate"] as const;
    if (existing.isActive && criticalFields.some((f) => f in body)) {
      throw new ApiError(
        400,
        "Deactivate the promotion before changing its value, type, or dates",
      );
    }

    let promotion;
    try {
      promotion = await PromotionModel.findByIdAndUpdate(req.params.id, body, {
        new: true,
      });
    } catch (err: unknown) {
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code: unknown }).code === 11000
      ) {
        throw new ApiError(409, "Promotion code already exists");
      }
      throw err;
    }

    if (!promotion) {
      throw new ApiError(404, "Promotion not found");
    }

    await logActivity({
      action: "UPDATE_PROMOTION",
      resource: "Promotion",
      resourceId: promotion._id.toString(),
      description: `Promotion ${promotion.code} updated`,
      metadata: sanitizeMetadata(body as Record<string, unknown>),
      req,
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
      description: `Promotion ${promotion.code} ${isActive ? "activated" : "deactivated"}`,
      metadata: {
        code: promotion.code,
        isActive,
      },
      req,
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
    const promotion = await PromotionModel.findById(req.params.id);

    if (!promotion) {
      throw new ApiError(404, "Promotion not found");
    }

    if (promotion.usedCount > 0) {
      throw new ApiError(
        409,
        "Cannot delete a promotion that has been applied to orders",
      );
    }

    await PromotionModel.findByIdAndDelete(req.params.id);

    await logActivity({
      action: "DELETE_PROMOTION",
      resource: "Promotion",
      resourceId: promotion._id.toString(),
      description: `Promotion ${promotion.code} deleted`,
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Promotion deleted successfully",
    });
  },
);

export const getPromotionProducts = asyncHandler(
  async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);
    const promotion = await PromotionModel.findById(req.params.id).lean();

    if (!promotion) {
      throw new ApiError(404, "Promotion not found");
    }

    if (promotion.appliesToAllProducts) {
      return sendResponse(res, {
        statusCode: 200,
        message: "Promotion applies to all products",
        data: { appliesToAll: true, products: [] },
      });
    }

    if (promotion.products.length === 0 && promotion.categories.length === 0) {
      return sendResponse(res, {
        statusCode: 200,
        message: "No products targeted by this promotion",
        data: { appliesToAll: false, products: [] },
      });
    }

    const orConditions: Record<string, unknown>[] = [];
    if (promotion.products.length > 0) {
      orConditions.push({ _id: { $in: promotion.products } });
    }
    if (promotion.categories.length > 0) {
      orConditions.push({ categories: { $in: promotion.categories } });
    }

    const baseQuery: QueryFilter<Product> = {
      status: "active",
      $or: orConditions,
    };

    const [products, total] = await Promise.all([
      ProductModel.find(baseQuery)
        .populate({
          path: "categories",
          populate: { path: "parent", select: "name _id" },
        })
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ProductModel.countDocuments(baseQuery),
    ]);

    return sendResponse(res, {
      statusCode: 200,
      message: "Promotion products fetched successfully",
      data: { appliesToAll: false, products },
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getPromotionByCode = asyncHandler(
  async (req: Request, res: Response) => {
    const promotion = await getActivePromotionByCode(String(req.params.code));

    if (!promotion) {
      throw new ApiError(404, "Promotion not found or has expired");
    }

    sendResponse(res, {
      statusCode: 200,
      message: "Promotion fetched successfully",
      data: promotion,
    });
  },
);

export const validatePromotion = asyncHandler(
  async (req: Request, res: Response) => {
    const { code, items } = req.body as ValidatePromotionDTO;

    const promotion = await getActivePromotionByCode(code);
    if (!promotion) {
      throw new ApiError(400, "Promotion code is invalid or has expired");
    }

    const productIds = items.map((item) => item.product);
    const products = await ProductModel.find({
      _id: { $in: productIds },
      status: "active",
    }).lean();

    const productMap = new Map(products.map((p) => [p._id.toString(), p]));

    let subtotal = 0;
    let discountAmount = 0;
    const appliesTo: string[] = [];

    for (const item of items) {
      const product = productMap.get(item.product);
      if (!product) continue;

      const categoryIds = (product.categories ?? []).map((c) => c.toString());
      const unitDiscount = calculateDiscount(
        product.price,
        promotion,
        product._id.toString(),
        categoryIds,
      );

      subtotal += product.price * item.quantity;
      discountAmount += unitDiscount * item.quantity;

      if (unitDiscount > 0) {
        appliesTo.push(item.product);
      }
    }

    if (promotion.minOrderAmount > 0 && subtotal < promotion.minOrderAmount) {
      throw new ApiError(
        400,
        `Minimum order amount of ${promotion.minOrderAmount} is required to use this promotion`,
      );
    }

    sendResponse(res, {
      statusCode: 200,
      message: "Promotion is valid",
      data: {
        promotion: {
          title: promotion.title,
          code: promotion.code,
          type: promotion.type,
          value: promotion.value,
        },
        subtotal,
        discountAmount,
        finalTotal: Math.max(subtotal - discountAmount, 0),
        freeShipping: promotion.type === "free_shipping",
        appliesTo,
      },
    });
  },
);
