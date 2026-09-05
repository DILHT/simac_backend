import type { Request, Response } from "express";
import { UserModel } from "@/server/models/user";
import type {
  CreateUserDTO,
  UpdateUserDTO,
  UpdateUserRoleDTO,
} from "@/server/validations/user/user.validation";
import { getAuthUser } from "@/server/utils/request.utils";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "./activity-log.controller";
import { uploadToCloudinary } from "@/server/utils/cloudinary";

export const getUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);

  const [users, total] = await Promise.all([
    UserModel.find().sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
    UserModel.countDocuments(),
  ]);

  sendResponse(res, {
    statusCode: 200,
    message: "Users fetched successfully",
    data: users.map((u) => u.toSafeObject()),
    meta: getPaginationMeta(total, page, limit),
  });
});

export const getUserById = asyncHandler(async (req, res) => {
  const user = await UserModel.findById(req.params.id);

  if (!user) throw new ApiError(404, "User not found");

  sendResponse(res, {
    statusCode: 200,
    message: "User fetched successfully",
    data: user.toSafeObject(),
  });
});

export const createUser = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateUserDTO;

    const existingEmail = await UserModel.findOne({ email: body.email });
    const existingPhone = body.phone
      ? await UserModel.findOne({ phone: body.phone })
      : null;

    if (existingEmail)
      throw new ApiError(
        409,
        `A user with this email: ${existingEmail.email} already exists`,
      );

    if (existingPhone)
      throw new ApiError(
        409,
        `A user with this phone number: ${existingPhone.phone} already exists`,
      );

    let avatar: string | null = null;

    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer, {
        folder: "simac/users",
        resource_type: "image",
        transformation: [
          { width: 400, height: 400, crop: "fill", gravity: "face" },
        ],
      });
      avatar = result.secure_url;
    } else if (body.avatar) {
      try {
        const url = new URL(body.avatar);
        if (url.protocol !== "https:") throw new Error();
        avatar = body.avatar;
      } catch {
        throw new ApiError(400, "Avatar must be a valid HTTPS URL");
      }
    }

    const user = await UserModel.create({ ...body, avatar });

    await logActivity({
      action: "CREATE",
      resource: "USER",
      resourceId: user._id.toString(),
      description: `User ${user.firstName} ${user.lastName} (${user.email}) created`,
      req,
    });

    sendResponse(res, {
      statusCode: 201,
      message: "User created successfully",
      data: user.toSafeObject(),
    });
  },
);

export const updateUser = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as UpdateUserDTO;

    // Build the update from named fields rather than spreading the request body.
    // validateRequest now strips unknown keys, but this handler feeds `$set`
    // directly, so it must not depend on upstream stripping to stay safe:
    // role, status and isActive are only ever settable via updateUserRole.
    const updateBody: UpdateUserDTO = {};
    if (body.firstName !== undefined) updateBody.firstName = body.firstName;
    if (body.lastName !== undefined) updateBody.lastName = body.lastName;
    if (body.phone !== undefined) updateBody.phone = body.phone;
    if (body.avatar !== undefined) updateBody.avatar = body.avatar;

    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer, {
        folder: "simac/users",
        public_id: `avatar_${req.params.id}`,
        overwrite: true,
        invalidate: true,
        resource_type: "image",
        transformation: [
          { width: 400, height: 400, crop: "fill", gravity: "face" },
        ],
      });
      updateBody.avatar = result.secure_url;
    }

    const user = await UserModel.findByIdAndUpdate(
      req.params.id,
      { $set: updateBody },
      { new: true, runValidators: true },
    );

    if (!user) throw new ApiError(404, "User not found");

    await logActivity({
      action: "UPDATE",
      resource: "USER",
      resourceId: user._id.toString(),
      description: `User ${user.firstName} ${user.lastName} (${user.email}) updated`,
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "User updated successfully",
      data: user.toSafeObject(),
    });
  },
);

/**
 * PATCH /users/:id/role — admin-only privilege changes.
 *
 * Split out of updateUser so that role/status/isActive can never ride along on a
 * profile edit. Guarded by requireAdmin at the route.
 */
export const updateUserRole = asyncHandler(async (req: Request, res: Response) => {
  const actor = getAuthUser(req);
  const body = req.body as UpdateUserRoleDTO;

  // An admin demoting or suspending themselves would lock the last admin out of
  // the panel with no way back in. Refuse rather than let it happen.
  if (actor.id === req.params.id) {
    throw new ApiError(400, "You cannot change your own role or status");
  }

  const user = await UserModel.findByIdAndUpdate(
    req.params.id,
    { $set: body },
    { new: true, runValidators: true },
  );

  if (!user) throw new ApiError(404, "User not found");

  // Privilege changes must not leave old sessions alive with the old role: the
  // access token embeds the role, and /auth/refresh would keep minting new ones.
  if (body.role !== undefined || body.status !== undefined || body.isActive === false) {
    await UserModel.updateOne({ _id: user._id }, { $set: { refreshTokens: [] } });
  }

  await logActivity({
    action: "UPDATE_ROLE",
    resource: "USER",
    resourceId: user._id.toString(),
    description: `Privileges changed for ${user.email}: ${JSON.stringify(body)}`,
    req,
  });

  sendResponse(res, {
    statusCode: 200,
    message: "User privileges updated successfully",
    data: user.toSafeObject(),
  });
});

export const deleteUser = asyncHandler(async (req, res) => {
  const user = await UserModel.findByIdAndDelete(req.params.id);

  if (!user) throw new ApiError(404, "User not found");

  await logActivity({
    action: "DELETE",
    resource: "USER",
    resourceId: user._id.toString(),
    description: `User ${user.firstName} ${user.lastName} (${user.email}) deleted`,
    req,
  });

  sendResponse(res, {
    statusCode: 200,
    message: "User deleted successfully",
  });
});
