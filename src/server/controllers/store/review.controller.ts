import type { Request, Response } from "express";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { OrderModel, ProductModel, ReviewModel } from "@/server/models/store";
import { UserModel } from "@/server/models/user";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { syncProductRatingStats } from "@/server/utils/store.utils";
import { logActivity } from "../user/activity-log.controller";
import type { CreateReviewDTO, UpdateReviewDTO } from "@/server/validations/store";
import { sanitizeMetadata } from "@/server/utils/string.utils";

export const getProductReviews = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params as Record<string, string>;
    const product = await ProductModel.findById(id).lean();
    if (!product) throw new ApiError(404, "Product not found");

    const { page, limit, skip } = getPagination(req.query);

    const [reviews, total] = await Promise.all([
      ReviewModel.find({ product: id, isActive: true })
        .populate("user", "firstName lastName avatar")
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ReviewModel.countDocuments({ product: id, isActive: true }),
    ]);

    sendResponse(res, {
      statusCode: 200,
      message: "Product reviews fetched successfully",
      data: reviews,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const createReview = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user?.id) throw new ApiError(401, "Authentication required");
    const { id } = req.params as Record<string, string>;
    const body = req.body as CreateReviewDTO;

    const product = await ProductModel.findById(id).lean();
    if (!product) throw new ApiError(404, "Product not found");

    const user = await UserModel.findById(req.user.id).select("email").lean();
    if (!user) throw new ApiError(401, "User not found");

    const hasPurchased = await OrderModel.exists({
      customerEmail: user.email,
      "items.product": product._id,
      orderStatus: "completed",
    });

    if (!hasPurchased) {
      throw new ApiError(
        403,
        "You can only review products you have purchased",
      );
    }

    const existing = await ReviewModel.findOne({ product: product._id, user: req.user.id });
    if (existing) {
      throw new ApiError(409, "You have already reviewed this product");
    }

    const review = await ReviewModel.create({
      product: product._id,
      user: req.user.id,
      rating: body.rating,
      comment: body.comment,
      isVerifiedPurchase: true,
    });

    await syncProductRatingStats(id);

    await logActivity({
      action: "CREATE_REVIEW",
      resource: "Review",
      resourceId: review._id.toString(),
      description: `Review submitted for product ${product.name}`,
      req,
    });

    sendResponse(res, {
      statusCode: 201,
      message: "Review submitted successfully",
      data: review,
    });
  },
);

export const updateReview = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user?.id) throw new ApiError(401, "Authentication required");
    const { id, reviewId } = req.params as Record<string, string>;
    const body = req.body as UpdateReviewDTO;

    const review = await ReviewModel.findOne({
      _id: reviewId,
      product: id,
      isActive: true,
    });

    if (!review) throw new ApiError(404, "Review not found");
    if (review.user.toString() !== req.user.id) {
      throw new ApiError(403, "You can only edit your own reviews");
    }

    if (body.rating !== undefined) review.rating = body.rating;
    if (body.comment !== undefined) review.comment = body.comment;
    await review.save();

    await syncProductRatingStats(id);

    await logActivity({
      action: "UPDATE_REVIEW",
      resource: "Review",
      resourceId: review._id.toString(),
      description: `Review updated for product ${id}`,
      metadata: sanitizeMetadata(body as Record<string, unknown>),
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Review updated successfully",
      data: review,
    });
  },
);

export const deleteReview = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user?.id) throw new ApiError(401, "Authentication required");
    const { id, reviewId } = req.params as Record<string, string>;

    const review = await ReviewModel.findOne({
      _id: reviewId,
      product: id,
      isActive: true,
    });

    if (!review) throw new ApiError(404, "Review not found");

    const isOwner = review.user.toString() === req.user.id;
    const isAdmin = req.user.role === "admin" || req.user.role === "manager";

    if (!isOwner && !isAdmin) {
      throw new ApiError(
        403,
        "You do not have permission to delete this review",
      );
    }

    await review.deleteOne();
    await syncProductRatingStats(id);

    await logActivity({
      action: "DELETE_REVIEW",
      resource: "Review",
      resourceId: review._id.toString(),
      description: `Review deleted for product ${id}`,
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Review deleted successfully",
    });
  },
);

export const removeReview = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user?.id) throw new ApiError(401, "Authentication required");
    const { id, reviewId } = req.params as Record<string, string>;

    const isAdmin = req.user.role === "admin" || req.user.role === "manager";
    if (!isAdmin) throw new ApiError(403, "Admin access required");

    const review = await ReviewModel.findOneAndUpdate(
      { _id: reviewId, product: id },
      { isActive: false },
      { new: true },
    );

    if (!review) throw new ApiError(404, "Review not found");

    await syncProductRatingStats(id);

    await logActivity({
      action: "REMOVE_REVIEW",
      resource: "Review",
      resourceId: review._id.toString(),
      description: `Review removed by admin for product ${id}`,
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Review removed successfully",
    });
  },
);
