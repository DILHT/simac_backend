import "dotenv/config";
import mongoose from "mongoose";
import { env } from "@/config/env";
import { UserModel } from "@/server/models/user";
import { hashPassword } from "@/server/utils/password";

const ADMIN_EMAIL = "admin@simac.org";
const ADMIN_PASSWORD = "ChangeThis123!"; // CHANGE BEFORE RUNNING

(async () => {
  await mongoose.connect(env.MONGODB_URI);

  const existing = await UserModel.findOne({ email: ADMIN_EMAIL });
  if (existing) {
    console.log("Admin already exists.");
    process.exit(0);
  }

  await UserModel.create({
    firstName: "Super",
    lastName: "Admin",
    email: ADMIN_EMAIL,
    password: await hashPassword(ADMIN_PASSWORD),
    role: "admin",
    status: "active",
    isActive: true,
    emailVerified: true,
    authProvider: "local",
  });

  console.log(`✅ Admin created: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  console.log("⚠️  CHANGE PASSWORD IMMEDIATELY after first login.");
  process.exit(0);
})();