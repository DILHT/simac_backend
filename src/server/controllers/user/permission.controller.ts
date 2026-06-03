import type { Request, Response } from "express";
import { PermissionModel } from "@/server/models/user/permission.model";
import { RoleModel } from "@/server/models/user/role.model";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "@/server/controllers/user/activity-log.controller";
import type {
  CreatePermissionDTO,
  UpdatePermissionDTO,
} from "@/server/validations/user";
import { sanitizeMetadata } from "@/server/utils/string.utils";

export const createPermission = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreatePermissionDTO;

    const exists = await PermissionModel.findOne({
      key: body.key.toUpperCase(),
    });
    if (exists) {
      throw new ApiError(409, "Permission key already exists");
    }

    const permission = await PermissionModel.create({
      ...body,
      key: body.key.toUpperCase(),
    });

    await logActivity({
      action: "CREATE_PERMISSION",
      resource: "Permission",
      resourceId: permission._id.toString(),
      description: `Permission ${permission.key} created`,
      metadata: { key: permission.key, resource: permission.resource },
      req,
    });

    sendResponse(res, {
      statusCode: 201,
      message: "Permission created successfully",
      data: permission,
    });
  },
);

export const getPermissions = asyncHandler(
  async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);

    const [permissions, total] = await Promise.all([
      PermissionModel.find().sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
      PermissionModel.countDocuments(),
    ]);

    sendResponse(res, {
      statusCode: 200,
      message: "Permissions fetched successfully",
      data: permissions,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getPermissionById = asyncHandler(
  async (req: Request, res: Response) => {
    const permission = await PermissionModel.findById(req.params.id);

    if (!permission) {
      throw new ApiError(404, "Permission not found");
    }

    sendResponse(res, {
      statusCode: 200,
      message: "Permission fetched successfully",
      data: permission,
    });
  },
);

export const updatePermission = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as UpdatePermissionDTO;

    if (body.key) {
      body.key = body.key.toUpperCase();
      const exists = await PermissionModel.findOne({
        key: body.key,
        _id: { $ne: req.params.id },
      });

      if (exists) {
        throw new ApiError(409, "Permission key already exists");
      }
    }

    const permission = await PermissionModel.findByIdAndUpdate(
      req.params.id,
      body,
      {
        new: true,
        runValidators: true,
      },
    );

    if (!permission) {
      throw new ApiError(404, "Permission not found");
    }

    await logActivity({
      action: "UPDATE_PERMISSION",
      resource: "Permission",
      resourceId: permission._id.toString(),
      description: `Permission ${permission.key} updated`,
      metadata: sanitizeMetadata(body as Record<string, unknown>),
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Permission updated successfully",
      data: permission,
    });
  },
);

export const deletePermission = asyncHandler(
  async (req: Request, res: Response) => {
    const permission = await PermissionModel.findById(req.params.id);

    if (!permission) {
      throw new ApiError(404, "Permission not found");
    }

    await PermissionModel.findByIdAndDelete(permission._id);

    await RoleModel.updateMany(
      { permissions: permission._id },
      { $pull: { permissions: permission._id } },
    );

    await logActivity({
      action: "DELETE_PERMISSION",
      resource: "Permission",
      resourceId: permission._id.toString(),
      description: `Permission ${permission.key} deleted`,
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Permission deleted successfully",
    });
  },
);
