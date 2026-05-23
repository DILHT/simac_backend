import type { Request, Response } from "express";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { InventoryModel, ProductModel } from "@/server/models/store";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "../user/activity-log.controller";
import {
  syncInventoryRecord,
  getActivePromotions,
  applyPromotionPricing,
} from "@/server/utils/store.utils";
import slugify from "slugify";
import { getActorId } from "@/server/utils/request.utils";
import { normalizeProductImages } from "@/server/utils/image";

export const createProduct = asyncHandler(
  async (req: Request, res: Response) => {
    const slug =
      req.body.slug ?? slugify(req.body.name, { lower: true, strict: true });

    const product = await ProductModel.create({
      ...req.body,
      slug,
      createdBy: getActorId(req),
      images: normalizeProductImages(req.body.images),
    });

    await syncInventoryRecord(
      product._id.toString(),
      product.stockQty ?? 0,
      product.lowStockThreshold ?? 5,
    );

    await logActivity({
      action: "AUTO_CREATE_INVENTORY",
      resource: "Inventory",
      resourceId: product._id.toString(),
      description: `Inventory auto-created for product ${product.name}`,
      actorName: "system",
      actorRole: "system",
      metadata: {
        productId: product._id.toString(),
        quantity: product.stockQty ?? 0,
      },
    });

    await logActivity({
      action: "CREATE_PRODUCT",
      resource: "Product",
      resourceId: product._id.toString(),
      description: `Product ${product.name} created`,
      metadata: { sku: product.sku },
      req,
    });

    sendResponse(res, {
      statusCode: 201,
      message: "Product created successfully",
      data: product,
    });
  },
);

export const getProducts = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = getPagination(req.query);

  const [rawProducts, total, activePromotions] = await Promise.all([
    ProductModel.find()
      .populate("categories")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ProductModel.countDocuments(),
    getActivePromotions(),
  ]);

  const products = rawProducts.map((product) => {
    const pricing = applyPromotionPricing(product, activePromotions);
    return pricing ? { ...product, ...pricing } : product;
  });

  sendResponse(res, {
    statusCode: 200,
    message: "Products fetched successfully",
    data: products,
    meta: getPaginationMeta(total, page, limit),
  });
});

export const getProductById = asyncHandler(
  async (req: Request, res: Response) => {
    const [rawProduct, activePromotions] = await Promise.all([
      ProductModel.findById(req.params.id).populate("categories").lean(),
      getActivePromotions(),
    ]);

    if (!rawProduct) {
      throw new ApiError(404, "Product not found");
    }

    const pricing = applyPromotionPricing(rawProduct, activePromotions);
    const product = pricing ? { ...rawProduct, ...pricing } : rawProduct;

    sendResponse(res, {
      statusCode: 200,
      message: "Product fetched successfully",
      data: product,
    });
  },
);

export const updateProduct = asyncHandler(
  async (req: Request, res: Response) => {
    const updatePayload = {
      ...req.body,
      ...(req.body.images
        ? { images: normalizeProductImages(req.body.images) }
        : {}),
      ...(req.body.name && !req.body.slug
        ? { slug: slugify(req.body.name, { lower: true, strict: true }) }
        : {}),
    };

    const product = await ProductModel.findByIdAndUpdate(
      req.params.id,
      updatePayload,
      {
        new: true,
      },
    );

    if (!product) {
      throw new ApiError(404, "Product not found");
    }

    await syncInventoryRecord(
      product._id.toString(),
      product.stockQty ?? 0,
      product.lowStockThreshold ?? 5,
    );

    await logActivity({
      action: "AUTO_SYNC_INVENTORY",
      resource: "Inventory",
      resourceId: product._id.toString(),
      description: `Inventory auto-synced for product ${product.name}`,
      actorName: "system",
      actorRole: "system",
      metadata: {
        productId: product._id.toString(),
        stockQty: product.stockQty ?? 0,
      },
    });

    await logActivity({
      action: "UPDATE_PRODUCT",
      resource: "Product",
      resourceId: product._id.toString(),
      description: `Product ${product.name} updated`,
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Product updated successfully",
      data: product,
    });
  },
);

export const deleteProduct = asyncHandler(
  async (req: Request, res: Response) => {
    const product = await ProductModel.findByIdAndDelete(req.params.id);

    if (!product) {
      throw new ApiError(404, "Product not found");
    }

    await InventoryModel.deleteOne({ product: product._id });

    await logActivity({
      action: "AUTO_DELETE_INVENTORY",
      resource: "Inventory",
      resourceId: product._id.toString(),
      description: `Inventory auto-deleted for product ${product.name}`,
      actorName: "system",
      actorRole: "system",
      metadata: { productId: product._id.toString() },
    });

    await logActivity({
      action: "DELETE_PRODUCT",
      resource: "Product",
      resourceId: product._id.toString(),
      description: `Product ${product.name} deleted`,
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Product deleted successfully",
    });
  },
);
