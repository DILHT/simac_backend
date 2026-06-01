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
import { getActorId } from "@/server/utils/request.utils";

export const createCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateCategoryDTO;
    const slug = body.slug ?? slugify(body.name, { lower: true, strict: true });

    const category = await CategoryModel.create({
      ...body,
      slug,
      createdBy: getActorId(req),
    });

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
      CategoryModel.find().populate("parent", "name _id").sort({ parent: 1, name: 1 }).skip(skip).limit(limit),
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
    const updatePayload = {
      ...body,
      ...(body.name && !body.slug
        ? { slug: slugify(body.name, { lower: true, strict: true }) }
        : {}),
    };

    const category = await CategoryModel.findByIdAndUpdate(
      req.params.id,
      updatePayload,
      {
        new: true,
      },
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
