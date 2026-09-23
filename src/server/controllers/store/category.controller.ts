import { CategoryModel, ProductModel } from "@/server/models/store";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import type { Request, Response } from "express";
import { logActivity } from "../user/activity-log.controller";
import type {
  CreateCategoryDTO,
  UpdateCategoryDTO,
} from "@/server/validations/store";
import slugify from "slugify";
import { getRequiredActorId } from "@/server/utils/request.utils";

const PROTECTED_PARENT_NAMES = ["instruments", "accessories"];

function isSystemCategory(cat: {
  isSystem?: boolean;
  parent?: unknown;
  name: string;
}): boolean {
  return (
    !!cat.isSystem ||
    (!cat.parent && PROTECTED_PARENT_NAMES.includes(cat.name.toLowerCase()))
  );
}

export const createCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateCategoryDTO;
    const slug = body.slug ?? slugify(body.name, { lower: true, strict: true });

    if (body.parent) {
      const parent = await CategoryModel.findById(body.parent);
      if (!parent) {
        throw new ApiError(400, "Parent category not found");
      }
      if (!PROTECTED_PARENT_NAMES.includes(parent.name.toLowerCase())) {
        throw new ApiError(
          400,
          "Parent must be the Instruments or Accessories category",
        );
      }
    }

    let category;
    try {
      category = await CategoryModel.create({
        ...body,
        slug,
        createdBy: getRequiredActorId(req),
      });
    } catch (err: unknown) {
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code: unknown }).code === 11000
      ) {
        throw new ApiError(
          409,
          "A category with that name or slug already exists",
        );
      }
      throw err;
    }

    await logActivity({
      action: "CREATE_CATEGORY",
      resource: "Category",
      resourceId: category._id.toString(),
      description: `Category ${category.name} created`,
      metadata: { slug: category.slug },
      req,
    });

    sendResponse(res, {
      statusCode: 201,
      message: "Category created successfully",
      data: category,
    });
  },
);

export const getCategories = asyncHandler(
  async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);

    const [categories, total] = await Promise.all([
      CategoryModel.find()
        .populate("parent", "name _id")
        .sort({ parent: 1, name: 1, _id: 1 })
        .skip(skip)
        .limit(limit),
      CategoryModel.countDocuments(),
    ]);

    sendResponse(res, {
      statusCode: 200,
      message: "Categories fetched successfully",
      data: categories,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getCategoryById = asyncHandler(
  async (req: Request, res: Response) => {
    const category = await CategoryModel.findById(req.params.id);

    if (!category) {
      throw new ApiError(404, "Category not found");
    }

    sendResponse(res, {
      statusCode: 200,
      message: "Category fetched successfully",
      data: category,
    });
  },
);

export const updateCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as UpdateCategoryDTO;

    const existing = await CategoryModel.findById(req.params.id);
    if (!existing) throw new ApiError(404, "Category not found");

    if (isSystemCategory(existing)) {
      if (body.isActive === false) {
        throw new ApiError(
          409,
          `The "${existing.name}" category is a system category and cannot be deactivated`,
        );
      }
      if (body.name && body.name !== existing.name) {
        throw new ApiError(
          409,
          `The "${existing.name}" category is a system category and cannot be renamed`,
        );
      }
      if (body.parent !== undefined) {
        throw new ApiError(
          409,
          `The "${existing.name}" category is a system category and its parent cannot be changed`,
        );
      }
    }

    const updatePayload: Record<string, unknown> = {};
    if (body.name !== undefined) updatePayload.name = body.name;
    if (body.slug !== undefined) updatePayload.slug = body.slug;
    if (body.description !== undefined)
      updatePayload.description = body.description;
    if (body.parent !== undefined) updatePayload.parent = body.parent;
    if (body.isActive !== undefined) updatePayload.isActive = body.isActive;
    if (body.name && !body.slug) {
      updatePayload.slug = slugify(body.name, { lower: true, strict: true });
    }

    const category = await CategoryModel.findByIdAndUpdate(
      req.params.id,
      updatePayload,
      { new: true },
    );

    if (!category) {
      throw new ApiError(404, "Category not found");
    }

    await logActivity({
      action: "UPDATE_CATEGORY",
      resource: "Category",
      resourceId: category._id.toString(),
      description: `Category ${category.name} updated`,
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Category updated successfully",
      data: category,
    });
  },
);

export const deleteCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const category = await CategoryModel.findById(req.params.id);

    if (!category) {
      throw new ApiError(404, "Category not found");
    }

    if (isSystemCategory(category)) {
      throw new ApiError(
        409,
        `The "${category.name}" category is a system category and cannot be deleted`,
      );
    }

    const childCount = await CategoryModel.countDocuments({
      parent: category._id,
    });
    if (childCount > 0) {
      throw new ApiError(
        409,
        `Cannot delete category: it has ${childCount} subcategory(ies). Remove them first.`,
      );
    }

    const assignedCount = await ProductModel.countDocuments({
      categories: category._id,
    });

    if (assignedCount > 0) {
      throw new ApiError(
        409,
        `Cannot delete category: ${assignedCount} product(s) are assigned to it`,
      );
    }

    await category.deleteOne();

    await logActivity({
      action: "DELETE_CATEGORY",
      resource: "Category",
      resourceId: category._id.toString(),
      description: `Category ${category.name} deleted`,
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Category deleted successfully",
    });
  },
);
