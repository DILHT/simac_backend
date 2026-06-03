import type { Request, Response } from "express";
import { RoleModel } from "@/server/models/user/role.model";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "@/server/controllers/user/activity-log.controller";
import type { CreateRoleDTO, UpdateRoleDTO } from "@/server/validations/user";
import { sanitizeMetadata } from "@/server/utils/string.utils";

export const createRole = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as CreateRoleDTO;

  const exists = await RoleModel.findOne({ name: body.name.trim() });
  if (exists) {
    throw new ApiError(409, "Role name already exists");
  }

  const role = await RoleModel.create({
    ...body,
    name: body.name.trim(),
    permissions: body.permissions ?? [],
  });

  await logActivity({
    action: "CREATE_ROLE",
    resource: "Role",
    resourceId: role._id.toString(),
    description: `Role ${role.name} created`,
    metadata: { permissionsCount: role.permissions.length },
  });

  sendResponse(res, {
    statusCode: 201,
    message: "Role created successfully",
    data: role,
  });
});

export const getRoles = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = getPagination(req.query);

  const [roles, total] = await Promise.all([
    RoleModel.find()
      .populate("permissions")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    RoleModel.countDocuments(),
  ]);

  sendResponse(res, {
    statusCode: 200,
    message: "Roles fetched successfully",
    data: roles,
    meta: getPaginationMeta(total, page, limit),
  });
});

export const getRoleById = asyncHandler(async (req: Request, res: Response) => {
  const role = await RoleModel.findById(req.params.id).populate("permissions");

  if (!role) {
    throw new ApiError(404, "Role not found");
  }

  sendResponse(res, {
    statusCode: 200,
    message: "Role fetched successfully",
    data: role,
  });
});

export const updateRole = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as UpdateRoleDTO;

  if (body.name) {
    const exists = await RoleModel.findOne({
      name: body.name.trim(),
      _id: { $ne: req.params.id },
    });

    if (exists) {
      throw new ApiError(409, "Role name already exists");
    }

    body.name = body.name.trim();
  }

  const role = await RoleModel.findByIdAndUpdate(req.params.id, body, {
    new: true,
    runValidators: true,
  });

  if (!role) {
    throw new ApiError(404, "Role not found");
  }

  await logActivity({
    action: "UPDATE_ROLE",
    resource: "Role",
    resourceId: role._id.toString(),
    description: `Role ${role.name} updated`,
    metadata: sanitizeMetadata(body as Record<string, unknown>),
  });

  sendResponse(res, {
    statusCode: 200,
    message: "Role updated successfully",
    data: role,
  });
});

export const deleteRole = asyncHandler(async (req: Request, res: Response) => {
  const role = await RoleModel.findByIdAndDelete(req.params.id);

  if (!role) {
    throw new ApiError(404, "Role not found");
  }

  await logActivity({
    action: "DELETE_ROLE",
    resource: "Role",
    resourceId: role._id.toString(),
    description: `Role ${role.name} deleted`,
    req,
  });

  sendResponse(res, {
    statusCode: 200,
    message: "Role deleted successfully",
  });
});
