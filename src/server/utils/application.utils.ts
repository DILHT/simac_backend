import { ROLES } from "@/types/roles";
import { UserModel } from "@/server/models/user";
import { ApiError } from "@/server/utils/ApiError";

interface StudentAccountData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export async function createStudentAccount(data: StudentAccountData) {
  const existingUser = await UserModel.findOne({ email: data.email });
  if (existingUser) {
    throw new ApiError(409, "A user with this email already exists");
  }

  return UserModel.create({
    firstName: data.firstName,
    lastName: data.lastName,
    email: data.email,
    phone: data.phone,
    role: ROLES.STUDENT,
    status: "pending",
    emailVerified: false,
    authProvider: "local",
  });
}
