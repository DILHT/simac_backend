import { ApplicationModel } from "@/server/models/application";
import { UserModel } from "@/server/models/user";
import { ApiError } from "@/server/utils/ApiError";

export async function createStudentAccount(applicationId: string) {
  const application = await ApplicationModel.findById(applicationId);
  if (!application) {
    throw new ApiError(404, "Application not found");
  }

  const existingUser = await UserModel.findOne({ email: application.email });
  if (existingUser) {
    throw new ApiError(409, "A user with this email already exists");
  }

  return UserModel.create({
    firstName: application.firstName,
    lastName: application.lastName,
    email: application.email,
    phone: application.phone,
    role: "student",
    status: "pending",
    emailVerified: false,
    authProvider: "local",
  });
}
