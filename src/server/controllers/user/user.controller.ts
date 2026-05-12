import { UserModel } from "@/server/models/user";
import type {
  CreateUserDTO,
  UpdateUserDTO,
} from "@/server/validations/user/user.validation";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "./activity-log.controller";

export const getUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);

  const [users, total] = await Promise.all([
    UserModel.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
    UserModel.countDocuments(),
  ]);

  sendResponse(res, {
    statusCode: 200,
    message: "Users fetched successfully",
    data: users,
    meta: getPaginationMeta(total, page, limit),
  });
});

export const getUserById = asyncHandler(async (req, res) => {
  const user = await UserModel.findById(req.params.id);

  if (!user) throw new ApiError(404, "User not found");

  sendResponse(res, {
    statusCode: 200,
    message: "User fetched successfully",
    data: user,
  });
});

export const createUser = asyncHandler(async (req, res) => {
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

  const user = await UserModel.create(body);

  logActivity({
    action: "CREATE",
    resource: "USER",
    resourceId: user._id.toString(),
    description: `User ${user.firstName} ${user.lastName} (${user.email}) created`,
    req,
  });

  sendResponse(res, {
    statusCode: 201,
    message: "User created successfully",
    data: user,
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  const body = req.body as UpdateUserDTO;

  const user = await UserModel.findByIdAndUpdate(
    req.params.id,
    { $set: body },
    { new: true, runValidators: true },
  );

  if (!user) throw new ApiError(404, "User not found");

  logActivity({
    action: "UPDATE",
    resource: "USER",
    resourceId: user._id.toString(),
    description: `User ${user.firstName} ${user.lastName} (${user.email}) updated`,
    req,
  });

  sendResponse(res, {
    statusCode: 200,
    message: "User updated successfully",
    data: user,
  });
});

export const deleteUser = asyncHandler(async (req, res) => {
  const user = await UserModel.findByIdAndDelete(req.params.id);

  if (!user) throw new ApiError(404, "User not found");

  logActivity({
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
