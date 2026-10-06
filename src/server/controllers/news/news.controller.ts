import type { Request, Response } from "express";
import { Types } from "mongoose";
import { NewsModel } from "@/server/models/news";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { applySearch } from "@/server/utils/searchFilter";
import { generateUniqueSlug } from "@/server/utils/slugify";
import { sanitizeHtml } from "@/server/utils/sanitizeHtml";
import { param } from "@/server/utils/params";
import { normalizeYouTube } from "@/server/utils/youtube";
import {
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} from "@/server/middleware/upload";
import { CLOUDINARY_FOLDERS } from "@/config/cloudinary";
import type {
  CreateNewsDTO,
  UpdateNewsDTO,
  ListNewsQueryDTO,
} from "@/server/validations/news";
 

const findNewsOrFail = async (rawId: string | string[]) => {
  const id = param(rawId);
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid news id");
  }
  const news = await NewsModel.findById(id);
  if (!news) throw new ApiError(404, "News article not found");
  return news;
};

const buildExcerpt = (content: string, max = 200): string => {
  const stripped = content
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_`~>-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return stripped.length <= max
    ? stripped
    : stripped.slice(0, max).trimEnd() + "…";
};

// ═════ PUBLIC ═══════════════════════════════════════════════════
export const listPublicNews = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListNewsQueryDTO;
    const { page, limit, skip } = getPagination(req.query);

    const filter: Record<string, unknown> = { status: "published" };
    if (query.category) filter.category = query.category;
    applySearch(filter, query.search, ["title", "content", "category"]);

    const sortBy = query.sortBy ?? "publishedAt";
    const sortOrder = query.sortOrder === "asc" ? 1 : -1;

    const [items, total] = await Promise.all([
      NewsModel.find(filter)
        .select("-content")
        .populate("author", "firstName lastName avatar")
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
      NewsModel.countDocuments(filter),
    ]);

    return sendResponse(res, {
      statusCode: 200,
      message: "News fetched successfully",
      data: items,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getPublicNewsBySlug = asyncHandler(
  async (req: Request, res: Response) => {
    const slug = param(req.params.slug);
    const news = await NewsModel.findOneAndUpdate(
      { slug, status: "published" },
      { $inc: { views: 1 } },
      { new: true },
    ).populate("author", "firstName lastName avatar");

    if (!news) throw new ApiError(404, "News article not found");

    return sendResponse(res, {
      statusCode: 200,
      message: "News fetched successfully",
      data: news,
    });
  },
);

// ═════ ADMIN ════════════════════════════════════════════════════
export const listAdminNews = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListNewsQueryDTO;
    const { page, limit, skip } = getPagination(req.query);

    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    if (query.category) filter.category = query.category;
    applySearch(filter, query.search, ["title", "content", "category"]);

    const sortBy = query.sortBy ?? "createdAt";
    const sortOrder = query.sortOrder === "asc" ? 1 : -1;

    const [items, total] = await Promise.all([
      NewsModel.find(filter)
        .select("-content")
        .populate("author", "firstName lastName avatar email")
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
      NewsModel.countDocuments(filter),
    ]);

    return sendResponse(res, {
      statusCode: 200,
      message: "News fetched successfully",
      data: items,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getAdminNewsById = asyncHandler(
  async (req: Request, res: Response) => {
    const id = param(req.params.id);
    const news = await NewsModel.findById(id)
      .populate("author", "firstName lastName avatar email")
      .lean();
    if (!news) throw new ApiError(404, "News article not found");

    return sendResponse(res, {
      statusCode: 200,
      message: "News fetched successfully",
      data: news,
    });
  },
);

export const createNews = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new ApiError(401, "Authentication required");
  const body = req.body as CreateNewsDTO;

  const slug = await generateUniqueSlug(body.title, async (candidate) => {
    const exists = await NewsModel.exists({ slug: candidate });
    return !!exists;
  });

  const content = sanitizeHtml(body.content);
  const excerpt = body.excerpt?.trim() || buildExcerpt(content);
  const status = body.status ?? "draft";
  const publishedAt = status === "published" ? new Date() : null;

  const news = await NewsModel.create({
    title: body.title,
    slug,
    excerpt,
    content,
    video: normalizeYouTube(body.video),
    category: body.category ?? "general",
    status,
    publishedAt,
    author: req.user._id,
    views: 0,
  });

  await news.populate("author", "firstName lastName avatar");

  return sendResponse(res, {
    statusCode: 201,
    message: "News article created successfully",
    data: news,
  });
});

export const updateNews = asyncHandler(async (req: Request, res: Response) => {
  const news = await findNewsOrFail(req.params.id);
  const body = req.body as UpdateNewsDTO;

  if (body.title !== undefined) news.title = body.title;
  if (body.content !== undefined) {
    const content = sanitizeHtml(body.content);
    news.content = content;
    if (body.excerpt === undefined) news.excerpt = buildExcerpt(content);
  }
  if (body.excerpt !== undefined) news.excerpt = body.excerpt;
  if (body.video !== undefined) news.video = normalizeYouTube(body.video);
  if (body.category !== undefined) news.category = body.category;

  if (body.status !== undefined && body.status !== news.status) {
    const wasNeverPublished = !news.publishedAt;
    news.status = body.status;
    if (body.status === "published" && wasNeverPublished) {
      news.publishedAt = new Date();
    }
  }

  await news.save();
  await news.populate("author", "firstName lastName avatar");

  return sendResponse(res, {
    statusCode: 200,
    message: "News article updated successfully",
    data: news,
  });
});

export const deleteNews = asyncHandler(async (req: Request, res: Response) => {
  const news = await findNewsOrFail(req.params.id);
  if (news.coverImage?.publicId) {
    await deleteFromCloudinary(news.coverImage.publicId);
  }
  await news.deleteOne();
  return sendResponse(res, {
    statusCode: 200,
    message: "News article deleted successfully",
    data: { id: news._id.toString() },
  });
});

export const publishNews = asyncHandler(async (req: Request, res: Response) => {
  const news = await findNewsOrFail(req.params.id);
  if (news.status === "published") {
    throw new ApiError(400, "News article is already published");
  }
  const wasNeverPublished = !news.publishedAt;
  news.status = "published";
  if (wasNeverPublished) news.publishedAt = new Date();
  await news.save();
  await news.populate("author", "firstName lastName avatar");
  return sendResponse(res, {
    statusCode: 200,
    message: "News article published successfully",
    data: news,
  });
});

export const unpublishNews = asyncHandler(
  async (req: Request, res: Response) => {
    const news = await findNewsOrFail(req.params.id);
    if (news.status === "draft") {
      throw new ApiError(400, "News article is already a draft");
    }
    news.status = "draft";
    await news.save();
    return sendResponse(res, {
      statusCode: 200,
      message: "News article unpublished",
      data: news,
    });
  },
);

export const uploadNewsCover = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.file) throw new ApiError(400, "No image file provided");

    const news = await findNewsOrFail(req.params.id);
    const oldPublicId = news.coverImage?.publicId;

    const uploaded = await uploadBufferToCloudinary(
      req.file.buffer,
      CLOUDINARY_FOLDERS.NEWS_COVERS,
    );

    news.coverImage = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      alt: news.title,
    };
    await news.save();

    if (oldPublicId) await deleteFromCloudinary(oldPublicId);

    await news.populate("author", "firstName lastName avatar");

    return sendResponse(res, {
      statusCode: 200,
      message: "Cover image uploaded successfully",
      data: news,
    });
  },
);