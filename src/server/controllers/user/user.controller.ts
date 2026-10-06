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
import { applySearch } from "@/server/utils/searchFilter";
import { logActivity } from "./activity-log.controller";
import { uploadToCloudinary } from "@/server/utils/cloudinary";
import { createInviteToken, sendInviteEmail } from "@/server/utils/invite.utils";

export const getUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  // Sent by the admin table all along, and read by nothing until now.
  const { search, status, role } = req.query as {
    search?: string;
    status?: string;
    role?: string;
  };

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (role) filter.role = role;
  applySearch(filter, search, ["firstName", "lastName", "email"]);

  const [users, total] = await Promise.all([
    UserModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    UserModel.countDocuments(filter),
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

    // Adding a user issues an invite: the account starts with no password and
    // the person sets one from an emailed link. Without this the row exists but
    // nobody can ever sign in to it, and no one is told the account was made.
    const { rawToken, tokenHash, expiresAt } = createInviteToken();

    const user = await UserModel.create({
      ...body,
      avatar,
      password: null,
      status: "pending",
      isActive: false,
      emailVerified: false,
      authProvider: "local",
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: expiresAt,
    });

    const inviter = await UserModel.findById(getAuthUser(req).id);

    sendInviteEmail({
      email: user.email,
      firstName: user.firstName,
      role: user.role,
      inviterName: inviter
        ? `${inviter.firstName} ${inviter.lastName}`
        : "An admin",
      rawToken,
    });

    await logActivity({
      action: "CREATE",
      resource: "USER",
      resourceId: user._id.toString(),
      description: `User ${user.firstName} ${user.lastName} (${user.email}) invited`,
      req,
    });

    sendResponse(res, {
      statusCode: 201,
      message: `User created. An invite has been sent to ${user.email}.`,
      data: user.toSafeObject(),
    });
  },
);

export const updateUser = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as UpdateUserDTO;

    // Named fields, not a spread: this feeds `$set` directly and must not rely on
    // upstream stripping. role/status/isActive are settable only via updateUserRole.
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

/** PATCH /users/:id/role — split from updateUser so privileges can't ride along on a profile edit. */
export const updateUserRole = asyncHandler(async (req: Request, res: Response) => {
  const actor = getAuthUser(req);
  const body = req.body as UpdateUserRoleDTO;

  // Guards against the last admin locking themselves out.
  if (actor.id === req.params.id) {
    throw new ApiError(400, "You cannot change your own role or status");
  }

  const user = await UserModel.findByIdAndUpdate(
    req.params.id,
    { $set: body },
    { new: true, runValidators: true },
  );

  if (!user) throw new ApiError(404, "User not found");

  // The access token embeds the role, and /auth/refresh would keep minting new ones.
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
