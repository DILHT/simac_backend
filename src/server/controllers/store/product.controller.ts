import type { Request, Response } from "express";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import mongoose from "mongoose";
import { CategoryModel, InventoryModel, ProductModel, ReviewModel } from "@/server/models/store";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "../user/activity-log.controller";
import {
  syncInventoryRecord,
  getActivePromotions,
  applyPromotionPricing,
} from "@/server/utils/store.utils";
import slugify from "slugify";
import { getRequiredActorId } from "@/server/utils/request.utils";
import { normalizeProductImages } from "@/server/utils/image";
import { uploadToCloudinary } from "@/server/utils/cloudinary";
import { containsMatcher } from "@/server/utils/escapeRegex";
import type { IProductImage } from "@/types/store.types";
import type { CreateProductDTO } from "@/server/validations/store/product.validation";

async function resolveProductImages(
  files: Express.Multer.File[] | undefined,
  bodyImages: CreateProductDTO["images"],
): Promise<IProductImage[]> {
  const existing: IProductImage[] = (bodyImages ?? []).map((img) => ({
    url: img.url,
    isPrimary: img.isPrimary ?? false,
    alt: img.alt ?? undefined,
  }));

  if (!files || files.length === 0) return existing;

  const uploaded = await Promise.all(
    files.map((file) =>
      uploadToCloudinary(file.buffer, {
        folder: "simac/products",
        resource_type: "image",
        transformation: [{ width: 800, height: 800, crop: "limit" }],
      }),
    ),
  );

  const newImages: IProductImage[] = uploaded.map((result) => ({
    url: result.secure_url,
    isPrimary: false,
  }));

  const all = [...existing, ...newImages];

  if (all.length > 0 && !all.some((img) => img.isPrimary)) {
    all[0] = { ...all[0], isPrimary: true };
  }

  return all;
}

export const createProduct = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateProductDTO;
    const slug =
      body.slug ?? slugify(body.name, { lower: true, strict: true });

    if (body.categories?.length) {
      const found = await CategoryModel.countDocuments({ _id: { $in: body.categories } });
      if (found !== body.categories.length) {
        throw new ApiError(400, "One or more categories do not exist");
      }
    }

    const uploadedFiles = Array.isArray(req.files)
      ? (req.files as Express.Multer.File[])
      : undefined;
    const images = await resolveProductImages(uploadedFiles, body.images);

    let product;
    try {
      product = await ProductModel.create({
        ...body,
        slug,
        createdBy: getRequiredActorId(req),
        images: normalizeProductImages(images),
      });
    } catch (err: unknown) {
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code: unknown }).code === 11000
      ) {
        throw new ApiError(409, "A product with that name, slug, or SKU already exists");
      }
      throw err;
    }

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
  const { search, status, category, isFeatured, parentCategoryName } = req.query as {
    search?: string;
    status?: string;
    category?: string;
    isFeatured?: string;
    parentCategoryName?: string;
  };

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (isFeatured === "true") filter.isFeatured = true;
  if (search) {
    // Escaped: this endpoint is PUBLIC, so an unescaped pattern here is an
    // unauthenticated backtracking attack against mongod. See escapeRegex.
    const rx = containsMatcher(search);
    filter.$or = [{ name: rx }, { sku: rx }];
  }
  if (category) {
    const categoryDoc = await CategoryModel.findOne({
      name: containsMatcher(String(category)),
    });
    if (categoryDoc) {
      filter.categories = categoryDoc._id;
    }
  }
  // Filter by all sub-categories whose parent matches the given name
  if (parentCategoryName) {
    const parentDoc = await CategoryModel.findOne({
      name: containsMatcher(String(parentCategoryName)),
      parent: null,
    });
    if (parentDoc) {
      const children = await CategoryModel.find(
        { parent: parentDoc._id },
        { _id: 1 },
      ).lean();
      filter.categories = { $in: children.map((c) => c._id) };
    }
  }

  const [rawProducts, total, activePromotions] = await Promise.all([
    ProductModel.find(filter)
      .populate({ path: "categories", populate: { path: "parent", select: "name _id" } })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ProductModel.countDocuments(filter),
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
    const body = req.body as CreateProductDTO;

    if (body.categories?.length) {
      const found = await CategoryModel.countDocuments({ _id: { $in: body.categories } });
      if (found !== body.categories.length) {
        throw new ApiError(400, "One or more categories do not exist");
      }
    }

    const uploadedFiles = Array.isArray(req.files)
      ? (req.files as Express.Multer.File[])
      : undefined;
    const hasFiles = uploadedFiles && uploadedFiles.length > 0;
    const hasBodyImages = body.images && body.images.length > 0;

    const imagesUpdate =
      hasFiles || hasBodyImages
        ? {
            images: normalizeProductImages(
              await resolveProductImages(uploadedFiles, body.images),
            ),
          }
        : {};

    const updatePayload = {
      ...body,
      ...imagesUpdate,
      ...(body.name && !body.slug
        ? { slug: slugify(body.name, { lower: true, strict: true }) }
        : {}),
    };

    const session = await mongoose.startSession();

    try {
      await session.withTransaction(async () => {
        let updated;
        try {
          updated = await ProductModel.findByIdAndUpdate(
            req.params.id,
            updatePayload,
            { new: true, session },
          );
        } catch (err: unknown) {
          if (
            typeof err === "object" &&
            err !== null &&
            "code" in err &&
            (err as { code: unknown }).code === 11000
          ) {
            throw new ApiError(409, "A product with that SKU already exists");
          }
          throw err;
        }

        if (!updated) throw new ApiError(404, "Product not found");

        await syncInventoryRecord(
          updated._id.toString(),
          updated.stockQty ?? 0,
          updated.lowStockThreshold ?? 5,
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    const product = await ProductModel.findById(req.params.id).lean();

    if (!product) {
      throw new ApiError(404, "Product not found");
    }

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
    const product = await ProductModel.findById(req.params.id);

    if (!product) {
      throw new ApiError(404, "Product not found");
    }

    const deleteSession = await mongoose.startSession();
    try {
      await deleteSession.withTransaction(async () => {
        await ProductModel.findByIdAndDelete(product._id, {
          session: deleteSession,
        });
        await Promise.all([
          InventoryModel.deleteOne(
            { product: product._id },
            { session: deleteSession },
          ),
          ReviewModel.deleteMany(
            { product: product._id },
            { session: deleteSession },
          ),
        ]);
      });
    } finally {
      await deleteSession.endSession();
    }

    await logActivity({
      action: "AUTO_DELETE_INVENTORY",
      resource: "Inventory",
      resourceId: product._id.toString(),
      description: `Inventory and reviews auto-deleted for product ${product.name}`,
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
