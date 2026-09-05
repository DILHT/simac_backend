import type { Request, Response } from "express";
import { Types } from "mongoose";
import { BlogModel } from "@/server/models/blog";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { generateUniqueSlug } from "@/server/utils/slugify";
import { sanitizeHtml } from "@/server/utils/sanitizeHtml";
import {
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} from "@/server/middleware/upload";
import { CLOUDINARY_FOLDERS } from "@/config/cloudinary";
import type {
  CreateBlogDTO,
  UpdateBlogDTO,
  ListBlogsQueryDTO,
} from "@/server/validations/blog";

// ─── Helpers ──────────────────────────────────────────────────────
const findBlogOrFail = async (id: string | string[]) => {
  const blogId = Array.isArray(id) ? id[0] : id;
  if (!blogId || !Types.ObjectId.isValid(blogId)) {
    throw new ApiError(400, "Invalid blog id");
  }
  const blog = await BlogModel.findById(blogId);
  if (!blog) throw new ApiError(404, "Blog not found");
  return blog;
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
export const listPublicBlogs = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListBlogsQueryDTO;
    const { page, limit, skip } = getPagination(req.query);

    const filter: Record<string, unknown> = { status: "published" };
    if (query.tag) filter.tags = query.tag;
    if (query.search) filter.$text = { $search: query.search };

    const sortBy = query.sortBy ?? "publishedAt";
    const sortOrder = query.sortOrder === "asc" ? 1 : -1;

    const [blogs, total] = await Promise.all([
      BlogModel.find(filter)
        .select("-content")
        .populate("author", "firstName lastName avatar")
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
      BlogModel.countDocuments(filter),
    ]);

    return sendResponse(res, {
      statusCode: 200,
      message: "Blogs fetched successfully",
      data: blogs,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getPublicBlogBySlug = asyncHandler(
  async (req: Request, res: Response) => {
    const { slug } = req.params;
    const blog = await BlogModel.findOneAndUpdate(
      { slug, status: "published" },
      { $inc: { views: 1 } },
      { new: true },
    ).populate("author", "firstName lastName avatar");

    if (!blog) throw new ApiError(404, "Blog not found");

    return sendResponse(res, {
      statusCode: 200,
      message: "Blog fetched successfully",
      data: blog,
    });
  },
);

// ═════ ADMIN ════════════════════════════════════════════════════
export const listAdminBlogs = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListBlogsQueryDTO;
    const { page, limit, skip } = getPagination(req.query);

    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    if (query.tag) filter.tags = query.tag;
    if (query.search) filter.$text = { $search: query.search };

    const sortBy = query.sortBy ?? "createdAt";
    const sortOrder = query.sortOrder === "asc" ? 1 : -1;

    const [blogs, total] = await Promise.all([
      BlogModel.find(filter)
        .select("-content")
        .populate("author", "firstName lastName avatar email")
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
      BlogModel.countDocuments(filter),
    ]);

    return sendResponse(res, {
      statusCode: 200,
      message: "Blogs fetched successfully",
      data: blogs,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getAdminBlogById = asyncHandler(
  async (req: Request, res: Response) => {
    const blog = await BlogModel.findById(req.params.id)
      .populate("author", "firstName lastName avatar email")
      .lean();
    if (!blog) throw new ApiError(404, "Blog not found");

    return sendResponse(res, {
      statusCode: 200,
      message: "Blog fetched successfully",
      data: blog,
    });
  },
);

export const createBlog = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new ApiError(401, "Authentication required");
  const body = req.body as CreateBlogDTO;

  const slug = await generateUniqueSlug(body.title, async (candidate) => {
    const exists = await BlogModel.exists({ slug: candidate });
    return !!exists;
  });

  const content = sanitizeHtml(body.content);
  const excerpt = body.excerpt?.trim() || buildExcerpt(content);
  const status = body.status ?? "draft";
  const publishedAt = status === "published" ? new Date() : null;

  const blog = await BlogModel.create({
    title: body.title,
    slug,
    excerpt,
    content,
    tags: body.tags ?? [],
    status,
    publishedAt,
    author: req.user._id,
    views: 0,
  });

  await blog.populate("author", "firstName lastName avatar");

  return sendResponse(res, {
    statusCode: 201,
    message: "Blog created successfully",
    data: blog,
  });
});

export const updateBlog = asyncHandler(async (req: Request, res: Response) => {
  const blog = await findBlogOrFail(req.params.id);
  const body = req.body as UpdateBlogDTO;

  if (body.title !== undefined) blog.title = body.title;
  if (body.content !== undefined) {
    const content = sanitizeHtml(body.content);
    blog.content = content;
    if (body.excerpt === undefined) blog.excerpt = buildExcerpt(content);
  }
  if (body.excerpt !== undefined) blog.excerpt = body.excerpt;
  if (body.tags !== undefined) blog.tags = body.tags;

  if (body.status !== undefined && body.status !== blog.status) {
    const wasNeverPublished = !blog.publishedAt;
    blog.status = body.status;
    if (body.status === "published" && wasNeverPublished) {
      blog.publishedAt = new Date();
    }
  }

  await blog.save();
  await blog.populate("author", "firstName lastName avatar");

  return sendResponse(res, {
    statusCode: 200,
    message: "Blog updated successfully",
    data: blog,
  });
});

export const deleteBlog = asyncHandler(async (req: Request, res: Response) => {
  const blog = await findBlogOrFail(req.params.id);
  // Best-effort: deleteFromCloudinary swallows its own errors, so a hiccup in
  // asset cleanup never blocks deletion of the record.
  if (blog.coverImage?.publicId) {
    await deleteFromCloudinary(blog.coverImage.publicId);
  }
  await blog.deleteOne();
  return sendResponse(res, {
    statusCode: 200,
    message: "Blog deleted successfully",
    data: { id: blog._id.toString() },
  });
});

export const publishBlog = asyncHandler(async (req: Request, res: Response) => {
  const blog = await findBlogOrFail(req.params.id);
  if (blog.status === "published") {
    throw new ApiError(400, "Blog is already published");
  }
  const wasNeverPublished = !blog.publishedAt;
  blog.status = "published";
  if (wasNeverPublished) blog.publishedAt = new Date();
  await blog.save();
  await blog.populate("author", "firstName lastName avatar");
  return sendResponse(res, {
    statusCode: 200,
    message: "Blog published successfully",
    data: blog,
  });
});

export const unpublishBlog = asyncHandler(
  async (req: Request, res: Response) => {
    const blog = await findBlogOrFail(req.params.id);
    if (blog.status === "draft") {
      throw new ApiError(400, "Blog is already a draft");
    }
    blog.status = "draft";
    await blog.save();
    return sendResponse(res, {
      statusCode: 200,
      message: "Blog unpublished",
      data: blog,
    });
  },
);

export const uploadBlogCover = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.file) throw new ApiError(400, "No image file provided");

    const blog = await findBlogOrFail(req.params.id);

    // If there's an existing cover, delete it from Cloudinary first (no orphans)
    const oldPublicId = blog.coverImage?.publicId;

    const uploaded = await uploadBufferToCloudinary(
      req.file.buffer,
      CLOUDINARY_FOLDERS.BLOG_COVERS,
    );

    blog.coverImage = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      alt: blog.title,
    };
    await blog.save();

    if (oldPublicId) await deleteFromCloudinary(oldPublicId);

    await blog.populate("author", "firstName lastName avatar");

    return sendResponse(res, {
      statusCode: 200,
      message: "Cover image uploaded successfully",
      data: blog,
    });
  },
);