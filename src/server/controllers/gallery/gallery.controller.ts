import type { Request, Response } from "express";
import { Types } from "mongoose";
import { GalleryModel } from "@/server/models/gallery";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { param } from "@/server/utils/params";
import {
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} from "@/server/middleware/upload";
import { CLOUDINARY_FOLDERS } from "@/config/cloudinary";
import type {
  CreateGalleryImageDTO,
  UpdateGalleryImageDTO,
  ListGalleryQueryDTO,
} from "@/server/validations/gallery";

const findImageOrFail = async (rawId: string | string[]) => {
  const id = param(rawId);
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid image id");
  }
  const img = await GalleryModel.findById(id);
  if (!img) throw new ApiError(404, "Gallery image not found");
  return img;
};

// ═════ PUBLIC ═══════════════════════════════════════════════════
export const listPublicGallery = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListGalleryQueryDTO;
    const { page, limit, skip } = getPagination(req.query);

    const filter: Record<string, unknown> = { isPublished: true };
    if (query.album) filter.album = query.album;
    if (query.category) filter.category = query.category;

    const [items, total] = await Promise.all([
      GalleryModel.find(filter)
        .sort({ order: 1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      GalleryModel.countDocuments(filter),
    ]);

    return sendResponse(res, {
      statusCode: 200,
      message: "Gallery fetched successfully",
      data: items,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

/** GET /gallery/albums — list distinct album names (published only). */
export const listAlbums = asyncHandler(async (_req: Request, res: Response) => {
  const albums = await GalleryModel.distinct("album", {
    isPublished: true,
    album: { $ne: null },
  });
  return sendResponse(res, {
    statusCode: 200,
    message: "Albums fetched successfully",
    data: albums,
  });
});

// ═════ ADMIN ════════════════════════════════════════════════════
export const listAdminGallery = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListGalleryQueryDTO;
    const { page, limit, skip } = getPagination(req.query);

    const filter: Record<string, unknown> = {};
    if (query.album) filter.album = query.album;
    if (query.category) filter.category = query.category;

    const [items, total] = await Promise.all([
      GalleryModel.find(filter)
        .populate("uploadedBy", "firstName lastName")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      GalleryModel.countDocuments(filter),
    ]);

    return sendResponse(res, {
      statusCode: 200,
      message: "Gallery fetched successfully",
      data: items,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

/**
 * POST /gallery — upload a new image (multipart/form-data).
 * multer puts the file on req.file; text fields on req.body.
 */
export const uploadGalleryImage = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) throw new ApiError(401, "Authentication required");
    if (!req.file) throw new ApiError(400, "No image file provided");

    const body = req.body as CreateGalleryImageDTO;

    const uploaded = await uploadBufferToCloudinary(
      req.file.buffer,
      CLOUDINARY_FOLDERS.GALLERY,
    );

    const image = await GalleryModel.create({
      title: body.title,
      caption: body.caption ?? "",
      album: body.album ?? null,
      category: body.category ?? "general",
      order: body.order ?? 0,
      isPublished: true,
      uploadedBy: req.user._id,
      image: {
        url: uploaded.url,
        publicId: uploaded.publicId,
        width: uploaded.width,
        height: uploaded.height,
      },
    });

    return sendResponse(res, {
      statusCode: 201,
      message: "Image uploaded successfully",
      data: image,
    });
  },
);

/** PATCH /gallery/:id — update metadata (not the image file itself). */
export const updateGalleryImage = asyncHandler(
  async (req: Request, res: Response) => {
    const image = await findImageOrFail(req.params.id);
    const body = req.body as UpdateGalleryImageDTO;

    if (body.title !== undefined) image.title = body.title;
    if (body.caption !== undefined) image.caption = body.caption;
    if (body.album !== undefined) image.album = body.album;
    if (body.category !== undefined) image.category = body.category;
    if (body.isPublished !== undefined) image.isPublished = body.isPublished;
    if (body.order !== undefined) image.order = body.order;

    await image.save();

    return sendResponse(res, {
      statusCode: 200,
      message: "Image updated successfully",
      data: image,
    });
  },
);

/** DELETE /gallery/:id — removes DB record AND the Cloudinary asset. */
export const deleteGalleryImage = asyncHandler(
  async (req: Request, res: Response) => {
    const image = await findImageOrFail(req.params.id);

    // Delete from Cloudinary first (best-effort), then the DB record
    if (image.image?.publicId) {
      await deleteFromCloudinary(image.image.publicId);
    }
    await image.deleteOne();

    return sendResponse(res, {
      statusCode: 200,
      message: "Image deleted successfully",
      data: { id: image._id.toString() },
    });
  },
);